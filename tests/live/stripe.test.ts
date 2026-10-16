import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { ledger, users } from '@/lib/db/schema';
import { stripe } from '@/lib/stripe/client';
import { customerFor } from '@/lib/stripe/cards';
import { chargeSaved, checkoutUrl } from '@/lib/stripe/charge';
import { autoTopUpIfLow } from '@/lib/stripe/auto';
import { topUpFrom } from '@/lib/stripe/decide';
import { apply } from '@/lib/stripe/ledger';
import { balanceOf, cleanUp, person } from '../db/people';

// Top-ups against Stripe's test mode and blethery_test, with Stripe's test
// cards: one that just works, one whose bank wants the payer to confirm, one
// that's declined. Needs STRIPE_SECRET_KEY set to a test key.

async function withCard(testCard: string, over: Partial<typeof users.$inferInsert> = {}) {
  const p = await person({ email: `test-${randomUUID()}@example.com`, ...over });
  const customer = await customerFor(p);
  const pm = await stripe().paymentMethods.attach(testCard, { customer });
  const card = {
    paymentMethod: pm.id,
    brand: pm.card?.brand ?? 'visa',
    last4: pm.card?.last4 ?? '',
  };
  const [u] = await db.update(users).set({ card }).where(eq(users.id, p.id)).returning();
  return u;
}

describe('topping up with a saved card', () => {
  afterAll(cleanUp);

  it('one tap charges $10 and credits it once, even when tapped twice or replayed', async () => {
    const u = await withCard('pm_card_visa');
    const key = `tap-${randomUUID()}`;
    expect(await chargeSaved(u, 'tap', key)).toBe('paid');
    expect(await chargeSaved(u, 'tap', key)).toBe('paid'); // the same press again: Stripe returns the same payment
    expect(await balanceOf(u.id)).toBe(10_000_000);
    const [row] = await db.select().from(ledger).where(eq(ledger.userId, u.id));
    const pi = await stripe().paymentIntents.retrieve(row.ref);
    expect(await apply(topUpFrom(pi)!)).toBe(false); // the webhook arriving afterwards
    expect(await balanceOf(u.id)).toBe(10_000_000);
  });

  it('a bank that wants the payer to confirm falls back to Stripe’s page', async () => {
    const u = await withCard('pm_card_authenticationRequired');
    expect(await chargeSaved(u, 'tap', `tap-${randomUUID()}`)).toBe('needs-confirmation');
    expect(await balanceOf(u.id)).toBe(0);
    expect(await checkoutUrl(u, 'https://blethery.ai')).toMatch(
      /^https:\/\/checkout\.stripe\.com\//,
    );
  });

  it('auto top-up adds $10 once when credit runs low, and never twice in its window', async () => {
    const u = await withCard('pm_card_visa', {
      balanceMicros: 1_000_000,
      prefs: { autoTopUp: true },
    });
    await Promise.all([autoTopUpIfLow(u.id), autoTopUpIfLow(u.id)]);
    await autoTopUpIfLow(u.id);
    expect(await balanceOf(u.id)).toBe(11_000_000);
  });

  it('a declined card switches auto top-up off and says why', async () => {
    const u = await withCard('pm_card_chargeCustomerFail', {
      balanceMicros: 500_000,
      prefs: { autoTopUp: true },
    });
    await autoTopUpIfLow(u.id);
    const [after] = await db.select().from(users).where(eq(users.id, u.id));
    expect(after.balanceMicros).toBe(500_000);
    expect(after.prefs.autoTopUp).toBe(false);
    expect(after.prefs.autoTopUpStopped).toMatch(/needed attention/);
  });
});
