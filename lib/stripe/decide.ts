// What a Stripe event means for someone's credit (pure, tested with event
// fixtures). Only the fields used here are typed, so fixtures stay small.
// Stripe amounts are cents; credit is micro-dollars (x 10,000).

export const TOP_UP_CENTS = 1000;
const centsToMicros = (cents: number) => cents * 10_000;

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

type Session = {
  id: string;
  mode: string;
  payment_status: string;
  amount_total: number | null;
  client_reference_id: string | null;
  payment_intent: string | { id: string } | null;
};

/** A completed Checkout pays out credit only once it's actually paid. */
export function topUpFrom(s: Session): LedgerEntry | null {
  if (s.mode !== 'payment' || s.payment_status !== 'paid' || !s.client_reference_id) return null;
  if (!s.amount_total || s.amount_total <= 0) return null;
  return {
    kind: 'topup',
    ref: s.id,
    micros: centsToMicros(s.amount_total),
    paymentIntent: idOf(s.payment_intent),
    userId: s.client_reference_id,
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
