import 'server-only';
import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { aiCalls } from '@/lib/db/schema';
import { getConfig } from '@/lib/config.server';
import { stackFor, type Stack, type Tier } from '@/lib/ai/stacks';
import { decideTier, type Bill } from '@/lib/money/math';
import { dayStart } from '@/lib/day';
import { resting } from '@/lib/http';
import type { User } from '@/lib/auth/session';

// Which stack this person gets for the next thing they do, and who pays.
// Basic-mode use is counted from ai_calls: a turn is a 'partner' call, a card
// answer a 'check' call.

export type Use = 'turn' | 'answer' | 'other';

export async function basicUseToday(user: User) {
  const since = dayStart(new Date(), user.timeZone);
  const [row] = await db
    .select({
      turns: sql<number>`count(*) filter (where ${aiCalls.job} = 'partner')::int`,
      answers: sql<number>`count(*) filter (where ${aiCalls.job} = 'check')::int`,
    })
    .from(aiCalls)
    .where(and(eq(aiCalls.userId, user.id), eq(aiCalls.tier, 'basic'), gte(aiCalls.at, since)));
  return row;
}

export async function basicSpentToday(): Promise<number> {
  const since = dayStart(new Date(), 'UTC');
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${aiCalls.costMicros}), 0)` })
    .from(aiCalls)
    .where(and(eq(aiCalls.tier, 'basic'), gte(aiCalls.at, since)));
  return Number(row.total);
}

export async function tierOf(user: User, use: Use) {
  const config = await getConfig();
  const premium = !user.prefs.forceBasic && (user.billingExempt || user.balanceMicros > 0);
  if (premium || use === 'other') {
    const tier: Tier = premium ? 'premium' : 'basic';
    return { tier, config } as const;
  }
  const [today, spent] = await Promise.all([basicUseToday(user), basicSpentToday()]);
  const decision = decideTier(
    {
      exempt: user.billingExempt,
      forceBasic: !!user.prefs.forceBasic,
      balanceMicros: user.balanceMicros,
      turnsToday: today.turns,
      answersToday: today.answers,
      basicSpentTodayMicros: spent,
      caps: {
        turns: config.basicTurnsPerDay,
        answers: config.basicAnswersPerDay,
        budgetMicros: config.basicDailyBudgetMicros,
      },
    },
    use,
  );
  return {
    tier: decision.tier,
    reason: 'reason' in decision ? decision.reason : undefined,
    config,
  } as const;
}

/** The stack and bill for the next thing this person does; throws (429) when basic mode is resting. */
export async function billFor(
  user: User,
  use: Use,
  requestId: string | null = null,
): Promise<{ stack: Stack; bill: Bill }> {
  const t = await tierOf(user, use);
  if (t.tier === 'resting')
    throw resting(t.reason === 'everyone' ? 'resting:everyone' : 'resting:your-day');
  return {
    stack: stackFor(t.tier, user.prefs, t.config),
    bill: {
      userId: user.id,
      requestId,
      tier: t.tier,
      exempt: user.billingExempt,
      markup: t.config.markup,
    },
  };
}
