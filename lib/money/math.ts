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

/** The price of something that cost us `costMicros`: cost times the markup, rounded up. */
export const priced = (costMicros: number, markup: number) => Math.ceil(costMicros * markup);

/** What the person is charged for a call that cost us `costMicros`. */
export function chargeFor(costMicros: number, bill: Bill): number {
  if (bill.tier !== 'premium' || bill.exempt) return 0;
  return priced(costMicros, bill.markup);
}

/**
 * "$7.42", "-$0.12", "$0.004" for amounts under a cent; `whole` writes a
 * round amount without its cents ("$10"), for amounts said in a sentence.
 */
export function formatUsd(micros: number, { whole = false } = {}): string {
  const sign = micros < 0 ? '-' : '';
  const usd = Math.abs(micros) / MICROS;
  if (usd > 0 && usd < 0.01) return `${sign}$${usd.toFixed(3)}`;
  // Thousands grouped ("$1,234.50"), as /admin's totals grow.
  const text = `${sign}$${usd.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  return whole ? text.replace(/\.00$/, '') : text;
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

/** Why basic mode is resting: their own day's limit, or everyone's budget for today. */
export type Resting = 'your-day' | 'everyone';

export type TierDecision = { tier: Tier } | { tier: 'resting'; reason: Resting };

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
