import { describe, expect, it } from 'vitest';
import { disputeFrom, refundFrom, topUpFrom } from '@/lib/stripe/decide';

const session = {
  id: 'cs_1',
  mode: 'payment',
  payment_status: 'paid',
  amount_total: 1000,
  client_reference_id: 'user-1',
  payment_intent: 'pi_1',
};

describe('topUpFrom', () => {
  it('credits a paid session to the person it was made for', () => {
    expect(topUpFrom(session)).toEqual({
      kind: 'topup',
      ref: 'cs_1',
      micros: 10_000_000,
      paymentIntent: 'pi_1',
      userId: 'user-1',
    });
  });
  it('credits nothing until it is paid, or without a person', () => {
    expect(topUpFrom({ ...session, payment_status: 'unpaid' })).toBeNull();
    expect(topUpFrom({ ...session, client_reference_id: null })).toBeNull();
    expect(topUpFrom({ ...session, mode: 'subscription' })).toBeNull();
  });
});

describe('refunds and disputes', () => {
  it('takes back each successful refund on its own key', () => {
    expect(
      refundFrom({ id: 're_1', amount: 400, status: 'succeeded', payment_intent: 'pi_1' }),
    ).toEqual({
      kind: 'refund',
      ref: 're_1',
      micros: -4_000_000,
      paymentIntent: 'pi_1',
    });
    expect(
      refundFrom({ id: 're_2', amount: 400, status: 'pending', payment_intent: 'pi_1' }),
    ).toBeNull();
  });
  it('a dispute takes back only what was not already refunded', () => {
    const d = { id: 'dp_1', amount: 1000, payment_intent: { id: 'pi_1' } };
    expect(disputeFrom(d, -4_000_000)?.micros).toBe(-6_000_000);
    expect(disputeFrom(d, -10_000_000)).toBeNull();
  });
});
