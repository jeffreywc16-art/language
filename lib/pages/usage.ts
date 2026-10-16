import 'server-only';
import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { aiCalls } from '@/lib/db/schema';
import { startOfUtcMonth } from '@/lib/admin/report';

/**
 * Someone's use this UTC month, for the credit page: how much they talked, what
 * it cost to run and what they were charged. Jack is never charged, so for him
 * the page also shows what a friend would have paid (Jack, 2026-10-16: "I wish
 * I could see my usage").
 */
export async function usageThisMonth(userId: string) {
  const [row] = await db
    .select({
      turns: sql<number>`count(*) filter (where ${aiCalls.job} = 'partner' and ${aiCalls.ok})::int`,
      answers: sql<number>`count(*) filter (where ${aiCalls.job} = 'check' and ${aiCalls.ok})::int`,
      basicTurns: sql<number>`count(*) filter (where ${aiCalls.job} = 'partner' and ${aiCalls.ok} and ${aiCalls.tier} = 'basic')::int`,
      cost: sql<string>`coalesce(sum(${aiCalls.costMicros}), 0)`,
      charged: sql<string>`coalesce(sum(${aiCalls.chargedMicros}), 0)`,
    })
    .from(aiCalls)
    .where(and(eq(aiCalls.userId, userId), gte(aiCalls.at, startOfUtcMonth())));
  return { ...row, cost: Number(row.cost), charged: Number(row.charged) };
}
