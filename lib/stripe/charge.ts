import 'server-only';
import { brand } from '@/lib/brand';
import { badRequest } from '@/lib/http';
import { stripe } from '@/lib/stripe/client';
import { customerFor } from '@/lib/stripe/cards';
import { topUpFrom, TOP_UP_CENTS } from '@/lib/stripe/decide';
import { apply } from '@/lib/stripe/ledger';
import type { User } from '@/lib/auth/session';

// Topping up: $10 on the card they saved, at once. If the bank wants the payer
// to confirm (3-D Secure), it falls back to Stripe's checkout page with their
// card already there. Credit comes from the payment itself (lib/stripe/decide),
// so the webhook arriving afterwards changes nothing.

export type TopUpResult = { paid: true } | { paid: false; confirmAt: string };

/** Charges the saved card. `key` makes a retry of the same request the same charge. */
export async function chargeSaved(
  user: User,
  why: 'tap' | 'auto',
  key: string,
): Promise<'paid' | 'needs-confirmation'> {
  if (!user.card) throw badRequest('Add a card first');
  try {
    const pi = await stripe().paymentIntents.create(
      {
        amount: TOP_UP_CENTS,
        currency: 'usd',
        customer: await customerFor(user),
        payment_method: user.card.paymentMethod,
        off_session: true,
        confirm: true,
        description: `${brand.name} credit`,
        metadata: { userId: user.id, why },
      },
      { idempotencyKey: key },
    );
    const entry = topUpFrom(pi);
    if (entry) await apply(entry);
    return pi.status === 'succeeded' ? 'paid' : 'needs-confirmation';
  } catch (e) {
    // The bank wants them to confirm, or the card was declined: let them pay on Stripe's page.
    if ((e as { type?: string }).type === 'StripeCardError') return 'needs-confirmation';
    throw e;
  }
}

/** Stripe's checkout page for one $10 top-up, their saved card offered first. */
export async function checkoutUrl(user: User, origin: string): Promise<string> {
  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    customer: await customerFor(user),
    client_reference_id: user.id,
    // Normal processing, like the one-tap charges (Managed Payments, Stripe as the
    // seller of record, is on by default for this account and adds 3.5%; Jack decides).
    managed_payments: { enabled: false },
    payment_intent_data: { metadata: { userId: user.id, why: 'checkout' } },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: TOP_UP_CENTS,
          product_data: { name: `${brand.name} credit` },
        },
      },
    ],
    success_url: `${origin}/credit?paid=1`,
    cancel_url: `${origin}/credit`,
  });
  if (!session.url) throw new Error('Stripe gave no checkout address');
  return session.url;
}

/** One tap: charge the saved card, or hand back Stripe's page when that can't be done here. */
export async function topUpNow(user: User, origin: string, key: string): Promise<TopUpResult> {
  if (user.card && (await chargeSaved(user, 'tap', key)) === 'paid') return { paid: true };
  return { paid: false, confirmAt: await checkoutUrl(user, origin) };
}
