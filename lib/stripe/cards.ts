import 'server-only';
import type Stripe from 'stripe';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users, type SavedCard } from '@/lib/db/schema';
import { brand } from '@/lib/brand';
import { badRequest } from '@/lib/http';
import { stripe } from '@/lib/stripe/client';
import type { User } from '@/lib/auth/session';

// A card on file: saved once at sign-up (or changed in Settings) on Stripe's
// own page in setup mode, so the app never sees card numbers and nothing is
// charged. The card then makes top-ups one tap (Jack, 2026-10-15).

/** Their Stripe customer, made the first time it's needed. */
export async function customerFor(user: User): Promise<string> {
  if (user.stripeCustomerId) return user.stripeCustomerId;
  const c = await stripe().customers.create(
    { email: user.email, name: user.name || undefined, metadata: { userId: user.id } },
    { idempotencyKey: `customer-${user.id}` },
  );
  await db.update(users).set({ stripeCustomerId: c.id }).where(eq(users.id, user.id));
  return c.id;
}

/** Stripe's page for saving a card; it comes back through /api/stripe/card. */
export async function cardSetupUrl(user: User, origin: string, returnTo: string): Promise<string> {
  const session = await stripe().checkout.sessions.create({
    mode: 'setup',
    currency: 'usd',
    // Managed Payments (on by default for this account) can't save cards at all.
    managed_payments: { enabled: false },
    // Only a card can be charged later with one tap (not Cash App, Klarna or a bank).
    allowed_payment_method_types: ['card'],
    customer: await customerFor(user),
    client_reference_id: user.id,
    setup_intent_data: { metadata: { userId: user.id }, description: `${brand.name} top-ups` },
    success_url: `${origin}/api/stripe/card?session={CHECKOUT_SESSION_ID}&to=${encodeURIComponent(returnTo)}`,
    cancel_url: `${origin}${returnTo}`,
  });
  if (!session.url) throw new Error('Stripe gave no address for saving a card');
  return session.url;
}

// Usually a card; Stripe's page also offers a bank through Link, which can be
// charged later just the same.
const cardOf = (pm: Stripe.PaymentMethod): SavedCard => ({
  paymentMethod: pm.id,
  brand: pm.card?.display_brand ?? pm.card?.brand ?? pm.us_bank_account?.bank_name ?? pm.type,
  last4: pm.card?.last4 ?? pm.us_bank_account?.last4 ?? '',
});

/**
 * Keeps the card a finished setup page saved. Called both when they come back
 * (so it shows at once) and from the webhook (in case they never do); saving
 * the same card twice is harmless.
 */
export async function keepCard(
  sessionId: string,
  expectUserId?: string,
): Promise<SavedCard | null> {
  const session = await stripe().checkout.sessions.retrieve(sessionId, {
    expand: ['setup_intent.payment_method'],
  });
  const userId = session.client_reference_id;
  if (session.mode !== 'setup' || session.status !== 'complete' || !userId) return null;
  if (expectUserId && userId !== expectUserId) throw badRequest('Not your card setup');
  const pm = (session.setup_intent as Stripe.SetupIntent | null)?.payment_method;
  if (!pm || typeof pm === 'string') return null;
  const card = cardOf(pm);
  const customer = typeof session.customer === 'string' ? session.customer : session.customer?.id;
  if (customer)
    await stripe().customers.update(customer, {
      invoice_settings: { default_payment_method: pm.id },
    });
  await db.update(users).set({ card }).where(eq(users.id, userId));
  return card;
}

/** Sign-up asks for a card once Stripe is switched on (Jack never pays, so not him). */
export const needsCard = (user: Pick<User, 'card' | 'billingExempt'>) =>
  !!process.env.STRIPE_SECRET_KEY && !user.card && !user.billingExempt;

export const cardLabel = (c: SavedCard) => {
  const name = `${c.brand.charAt(0).toUpperCase()}${c.brand.slice(1)}`;
  return c.last4 ? `${name} •••• ${c.last4}` : name;
};
