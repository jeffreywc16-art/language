import { describe, expect, it } from 'vitest';
import {
  chargeFor,
  decideTier,
  formatUsd,
  grantFor,
  type Bill,
  type TierInput,
} from '@/lib/money/math';
import { dayStart } from '@/lib/day';

const bill = (over: Partial<Bill> = {}): Bill => ({
  userId: 'u',
  requestId: null,
  tier: 'premium',
  exempt: false,
  markup: 2,
  ...over,
});

describe('chargeFor', () => {
  it('charges cost times the markup, rounded up', () => {
    expect(chargeFor(1001, bill())).toBe(2002);
    expect(chargeFor(333, bill({ markup: 1.5 }))).toBe(500);
  });
  it('charges nothing in basic mode, for exempt people or admin tools', () => {
    expect(chargeFor(1000, bill({ tier: 'basic' }))).toBe(0);
    expect(chargeFor(1000, bill({ exempt: true }))).toBe(0);
    expect(chargeFor(1000, bill({ tier: 'admin' }))).toBe(0);
  });
});

describe('formatUsd', () => {
  it('shows dollars, negatives and fractions of a cent', () => {
    expect(formatUsd(7_420_000)).toBe('$7.42');
    expect(formatUsd(-120_000)).toBe('-$0.12');
    expect(formatUsd(4_000)).toBe('$0.004');
    expect(formatUsd(1_234_500_000)).toBe('$1,234.50');
  });
});

describe('grantFor', () => {
  it('grants the invite credit while the budget lasts, then partial, then nothing', () => {
    expect(grantFor(10e6, 50e6, 0)).toBe(10e6);
    expect(grantFor(10e6, 50e6, 45e6)).toBe(5e6);
    expect(grantFor(10e6, 50e6, 50e6)).toBe(0);
    expect(grantFor(10e6, 50e6, 60e6)).toBe(0);
  });
});

describe('decideTier', () => {
  const base: TierInput = {
    exempt: false,
    forceBasic: false,
    balanceMicros: 0,
    turnsToday: 0,
    answersToday: 0,
    basicSpentTodayMicros: 0,
    caps: { turns: 60, answers: 120, budgetMicros: 3e6 },
  };
  it('is premium with credit or when exempt', () => {
    expect(decideTier({ ...base, balanceMicros: 1 }, 'turn').tier).toBe('premium');
    expect(decideTier({ ...base, exempt: true }, 'turn').tier).toBe('premium');
  });
  it('is basic without credit, and forceBasic wins over everything', () => {
    expect(decideTier(base, 'turn').tier).toBe('basic');
    expect(
      decideTier({ ...base, exempt: true, balanceMicros: 5e6, forceBasic: true }, 'turn').tier,
    ).toBe('basic');
  });
  it('rests when their day or everyone’s budget is used up', () => {
    expect(decideTier({ ...base, turnsToday: 60 }, 'turn')).toEqual({
      tier: 'resting',
      reason: 'your-day',
    });
    expect(decideTier({ ...base, turnsToday: 60 }, 'answer').tier).toBe('basic');
    expect(decideTier({ ...base, basicSpentTodayMicros: 3e6 }, 'answer')).toEqual({
      tier: 'resting',
      reason: 'everyone',
    });
  });
});

describe('dayStart', () => {
  it('is local midnight in their time zone', () => {
    const now = new Date('2026-10-15T03:30:00Z'); // 20:30 the day before in Los Angeles
    expect(dayStart(now, 'America/Los_Angeles').toISOString()).toBe('2026-10-14T07:00:00.000Z');
    expect(dayStart(now, 'UTC').toISOString()).toBe('2026-10-15T00:00:00.000Z');
  });

  it('is midnight on a daylight-saving day too', () => {
    // 2026-11-01 in Chicago: midnight was still daylight time (UTC-5), the evening is UTC-6.
    const evening = new Date('2026-11-02T03:00:00Z'); // 21:00 on Nov 1 in Chicago
    expect(dayStart(evening, 'America/Chicago').toISOString()).toBe('2026-11-01T05:00:00.000Z');
    expect(dayStart(evening, 'America/Chicago', 1).toISOString()).toBe('2026-11-02T06:00:00.000Z');
  });
});
