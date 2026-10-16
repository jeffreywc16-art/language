import type Stripe from 'stripe';
import { open } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { stripe } from '@/lib/stripe/client';
import { disputeFrom, refundFrom, topUpFrom } from '@/lib/stripe/decide';
import { apply, refundedOn } from '@/lib/stripe/ledger';

// Stripe tells us about money moving. The signature is the authentication;
// every write is idempotent (lib/stripe/ledger.ts), so Stripe can retry freely.
export const POST = open(async (req) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error('STRIPE_WEBHOOK_SECRET is not set');
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(
      await req.text(),
      req.headers.get('stripe-signature') ?? '',
      secret,
    );
  } catch {
    throw badRequest('Bad signature');
  }
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const entry = topUpFrom(event.data.object);
      if (entry) await apply(entry);
      break;
    }
    case 'refund.created':
    case 'refund.updated': {
      const entry = refundFrom(event.data.object);
      if (entry) await apply(entry);
      break;
    }
    case 'charge.dispute.created': {
      const d = event.data.object;
      const pi =
        typeof d.payment_intent === 'string' ? d.payment_intent : (d.payment_intent?.id ?? null);
      const entry = disputeFrom(d, await refundedOn(pi));
      if (entry) await apply(entry);
      break;
    }
  }
  return Response.json({ received: true });
});
