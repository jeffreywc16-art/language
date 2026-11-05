import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { metered } from '@/lib/money/meter';
import type { Bill } from '@/lib/money/math';
import { adjustCredit } from '@/lib/admin/credit';
import { apply, refundedOn } from '@/lib/stripe/ledger';
import { disputeFrom, refundFrom, topUpFrom } from '@/lib/stripe/decide';
import { balanceOf, cleanUp, person } from './people';

const bill = (userId: string, over: Partial<Bill> = {}): Bill => ({
  userId,
  requestId: null,
  tier: 'premium',
  exempt: false,
  markup: 2,
  ...over,
});

describe('charging for calls', async () => {
  afterAll(cleanUp);

  it('charges cost x markup to a premium person, nothing in basic mode or when exempt', async () => {
    const p = await person({ balanceMicros: 1_000_000 });
    await metered(bill(p.id), 'test', 'openai/gpt-oss-120b', async () => ({
      value: 1,
      costUsd: 0.01,
    }));
    expect(await balanceOf(p.id)).toBe(1_000_000 - 20_000);
    await metered(bill(p.id, { tier: 'basic' }), 'test', 'x', async () => ({
      value: 1,
      costUsd: 0.01,
    }));
    await metered(bill(p.id, { exempt: true }), 'test', 'x', async () => ({
      value: 1,
      costUsd: 0.01,
    }));
    expect(await balanceOf(p.id)).toBe(980_000);
  });

  it('estimates from the price table when the provider gives no cost', async () => {
    const p = await person({ balanceMicros: 1_000_000 });
    await metered(bill(p.id), 'test', 'cartesia:sonic-3.6:v', async () => ({
      value: 1,
      units: { characters: 100 },
    }));
    expect(await balanceOf(p.id)).toBe(1_000_000 - 8_000); // 100 chars x $0.00004 x 2
  });

  it('a failed call records and charges nothing, and still throws', async () => {
    const p = await person({ balanceMicros: 1_000_000 });
    await expect(
      metered(bill(p.id), 'test', 'x', async () => Promise.reject(new Error('boom'))),
    ).rejects.toThrow('boom');
    expect(await balanceOf(p.id)).toBe(1_000_000);
  });
});

describe('Stripe money in, once', async () => {
  afterAll(cleanUp);

  it('a replayed top-up credits once; refunds and a dispute take back only what is due', async () => {
    const p = await person();
    const pi = `pi_${randomUUID()}`;
    const payment = {
      id: pi,
      status: 'succeeded',
      amount_received: 1000,
      metadata: { userId: p.id },
    };
    expect(await apply(topUpFrom(payment)!)).toBe(true);
    expect(await apply(topUpFrom(payment)!)).toBe(false);
    expect(await balanceOf(p.id)).toBe(10_000_000);

    const refund = refundFrom({
      id: `re_${randomUUID()}`,
      amount: 300,
      status: 'succeeded',
      payment_intent: pi,
    })!;
    expect(await apply(refund)).toBe(true);
    expect(await apply(refund)).toBe(false);
    expect(await balanceOf(p.id)).toBe(7_000_000);

    const dispute = disputeFrom(
      { id: `dp_${randomUUID()}`, amount: 1000, payment_intent: pi },
      await refundedOn(pi),
    )!;
    expect(dispute.micros).toBe(-7_000_000);
    expect(await apply(dispute)).toBe(true);
    expect(await balanceOf(p.id)).toBe(0);
  });
});

describe('a credit adjustment, once', async () => {
  afterAll(cleanUp);

  it('sent again with its key (a retry after no answer), it moves the balance once', async () => {
    const p = await person();
    const key = randomUUID();
    await adjustCredit(p.id, 2_000_000, 'walk', key);
    await adjustCredit(p.id, 2_000_000, 'walk', key);
    expect(await balanceOf(p.id)).toBe(2_000_000);
    await adjustCredit(p.id, 2_000_000, 'another', randomUUID());
    expect(await balanceOf(p.id)).toBe(4_000_000);
  });
});
