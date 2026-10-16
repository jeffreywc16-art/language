import 'server-only';
import Stripe from 'stripe';
import { headers } from 'next/headers';
import { HttpError } from '@/lib/http';

// Stripe, for $10 top-ups. Friends save a card at sign-up (lib/stripe/cards.ts)
// and top up with one tap or automatically (lib/stripe/charge.ts); Stripe's own
// checkout page is the fallback when a bank wants the payer to confirm.

let client: Stripe | null = null;

/** Whether Stripe is switched on. The site went up before it (Jack, 2026-10-15). */
export const stripeReady = () => !!process.env.STRIPE_SECRET_KEY;

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new HttpError(503, 'Top-ups aren’t switched on yet. They’re coming soon.');
  return (client ??= new Stripe(key));
}

/** Where to send someone back to, on this deployment. */
export async function originOf(): Promise<string> {
  const h = await headers();
  return `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
}
