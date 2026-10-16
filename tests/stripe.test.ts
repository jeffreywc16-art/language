import { describe, expect, it } from 'vitest';
import { disputeFrom, refundFrom, topUpFrom } from '@/lib/stripe/decide';

const payment = {
  id: 'pi_1',
  status: 'succeeded',
  amount_received: 1000,
  metadata: { userId: 'user-1' },
};

describe('topUpFrom', () => {
  it('credits a succeeded payment to the person it was made for, keyed by the payment', () => {
    expect(topUpFrom(payment)).toEqual({
      kind: 'topup',
      ref: 'pi_1',
      micros: 10_000_000,
      paymentIntent: 'pi_1',
      userId: 'user-1',
    });
  });
  it('credits nothing until it succeeds, or without a person', () => {
    expect(topUpFrom({ ...payment, status: 'requires_action' })).toBeNull();
    expect(topUpFrom({ ...payment, metadata: {} })).toBeNull();
    expect(topUpFrom({ ...payment, amount_received: 0 })).toBeNull();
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
