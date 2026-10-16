import 'server-only';
import Stripe from 'stripe';
import { brand } from '@/lib/brand';
import { TOP_UP_CENTS } from '@/lib/stripe/decide';
import { HttpError } from '@/lib/http';

// Stripe: one-off $10 top-ups through Checkout. Payment methods come from the
// Stripe dashboard; a delayed one completes unpaid and is credited later, on
// checkout.session.async_payment_succeeded (app/api/stripe/webhook).

let client: Stripe | null = null;
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  // The site went up before Stripe (Jack, 2026-10-15): say so plainly until it's switched on.
  if (!key) throw new HttpError(503, 'Top-ups aren’t switched on yet. They’re coming soon.');
  return (client ??= new Stripe(key));
}

export async function checkoutUrl(userId: string, email: string, origin: string): Promise<string> {
  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    customer_email: email,
    client_reference_id: userId,
    payment_intent_data: { metadata: { userId } },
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
    success_url: `${origin}/credit?paid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/credit`,
  });
  if (!session.url) throw new Error('Stripe gave no checkout address');
  return session.url;
}
