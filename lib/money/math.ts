import type { Tier } from '@/lib/ai/stacks';

// Money arithmetic and the tier decision (pure, tested). Amounts are integer
// micro-dollars (1e-6 USD) everywhere.

export const MICROS = 1_000_000;

/** Who pays for a call: the person (premium), Jack (basic, admin tools), or nobody (exempt). */
export type Bill = {
  userId: string | null;
  /** Groups a turn's or a sitting's calls on /admin. */
  requestId: string | null;
  tier: Tier | 'admin';
  exempt: boolean;
  markup: number;
};

export const usdToMicros = (usd: number) => Math.max(0, Math.ceil(usd * MICROS));

/** What the person is charged for a call that cost us `costMicros`. */
export function chargeFor(costMicros: number, bill: Bill): number {
  if (bill.tier !== 'premium' || bill.exempt) return 0;
  return Math.ceil(costMicros * bill.markup);
}

/** "$7.42", "-$0.12", "$0.004" for amounts under a cent. */
export function formatUsd(micros: number): string {
  const sign = micros < 0 ? '-' : '';
  const usd = Math.abs(micros) / MICROS;
  if (usd > 0 && usd < 0.01) return `${sign}$${usd.toFixed(3)}`;
  return `${sign}$${usd.toFixed(2)}`;
}

/** The free credit an invite grants now: what's left of the month's budget, up to the invite's credit. */
export function grantFor(
  creditMicros: number,
  budgetMicros: number,
  grantedMicros: number,
): number {
  return Math.max(0, Math.min(creditMicros, budgetMicros - grantedMicros));
}

export type TierInput = {
  exempt: boolean;
  forceBasic: boolean;
  balanceMicros: number;
  /** Basic-mode use in the person's own day. */
  turnsToday: number;
  answersToday: number;
  /** What basic mode has cost across everyone this UTC day. */
  basicSpentTodayMicros: number;
  caps: { turns: number; answers: number; budgetMicros: number };
};

export type TierDecision = { tier: Tier } | { tier: 'resting'; reason: 'your-day' | 'everyone' };

/** Premium while there's credit; basic after; resting when basic mode is used up for today. */
export function decideTier(i: TierInput, use: 'turn' | 'answer'): TierDecision {
  if (!i.forceBasic && (i.exempt || i.balanceMicros > 0)) return { tier: 'premium' };
  if (i.basicSpentTodayMicros >= i.caps.budgetMicros)
    return { tier: 'resting', reason: 'everyone' };
  const used = use === 'turn' ? i.turnsToday : i.answersToday;
  const cap = use === 'turn' ? i.caps.turns : i.caps.answers;
  if (used >= cap) return { tier: 'resting', reason: 'your-day' };
  return { tier: 'basic' };
}

/** Midnight at the start of `now`'s day in a time zone, as a Date (for "today" queries). */
export function startOfDay(now: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const into = (get('hour') * 3600 + get('minute') * 60 + get('second')) * 1000;
  return new Date(Math.floor((now.getTime() - into) / 1000) * 1000);
}
