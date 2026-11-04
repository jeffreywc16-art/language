// What a Stripe event means for someone's credit (pure, tested with event
// fixtures). Only the fields used here are typed, so fixtures stay small.
// Stripe amounts are cents; credit is micro-dollars (x 10,000).

export const TOP_UP_CENTS = 1000;
const centsToMicros = (cents: number) => cents * 10_000;
/** What one top-up adds, in credit. */
export const TOP_UP_MICROS = centsToMicros(TOP_UP_CENTS);
/** Auto top-up adds TOP_UP_MICROS when credit drops under this (lib/stripe/auto.ts). */
export const AUTO_BELOW_MICROS = 2_000_000;

const idOf = (v: string | { id: string } | null | undefined) =>
  typeof v === 'string' ? v : (v?.id ?? null);

export type LedgerEntry = {
  kind: 'topup' | 'refund';
  ref: string;
  micros: number;
  paymentIntent: string | null;
  /** Known for a top-up; refunds and disputes find it through the top-up's payment intent. */
  userId?: string;
};

type Payment = {
  id: string;
  status: string;
  amount_received: number;
  metadata: Record<string, string> | null;
};

/**
 * Every top-up, however it was paid (one tap on the saved card, auto top-up,
 * or Stripe's checkout page), is one PaymentIntent tagged with the person's
 * id. Crediting from the payment itself, keyed by its id, means one payment
 * can only ever be credited once, whichever events arrive.
 */
export function topUpFrom(p: Payment): LedgerEntry | null {
  const userId = p.metadata?.userId;
  if (p.status !== 'succeeded' || !userId || p.amount_received <= 0) return null;
  return {
    kind: 'topup',
    ref: p.id,
    micros: centsToMicros(p.amount_received),
    paymentIntent: p.id,
    userId,
  };
}

type Refund = {
  id: string;
  amount: number;
  status: string | null;
  payment_intent: string | { id: string } | null;
};

/** Each successful refund takes back what it returned, keyed by the refund, so partial refunds add up. */
export function refundFrom(r: Refund): LedgerEntry | null {
  if (r.status !== 'succeeded' || r.amount <= 0) return null;
  return {
    kind: 'refund',
    ref: r.id,
    micros: -centsToMicros(r.amount),
    paymentIntent: idOf(r.payment_intent),
  };
}

type Dispute = { id: string; amount: number; payment_intent: string | { id: string } | null };

/**
 * A dispute takes back what wasn't already refunded on that payment, keyed by
 * the dispute. A dispute Jack wins is put back by hand on /admin.
 */
export function disputeFrom(d: Dispute, refundedMicros: number): LedgerEntry | null {
  const micros = centsToMicros(d.amount) - Math.abs(refundedMicros);
  if (micros <= 0) return null;
  return { kind: 'refund', ref: d.id, micros: -micros, paymentIntent: idOf(d.payment_intent) };
}
