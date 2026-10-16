import 'server-only';
import { desc, eq, gte, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '@/lib/db';
import { aiCalls, ledger, users } from '@/lib/db/schema';

// What /admin shows Jack: who's here and what they cost, the month's money,
// and cost by provider. Months are UTC calendar months, like the free-credit
// budget (lib/invites/join.ts). Sums of bigint come back from Postgres as
// numeric strings, hence the Number()s.

export const startOfUtcMonth = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

const sum = (col: unknown, where?: ReturnType<typeof sql>) =>
  where
    ? sql<string>`coalesce(sum(${col}) filter (where ${where}), 0)`
    : sql<string>`coalesce(sum(${col}), 0)`;

export type PersonRow = {
  id: string;
  name: string;
  email: string;
  balanceMicros: number;
  invitedBy: string | null;
  joined: Date;
  deleted: boolean;
  exempt: boolean;
  /** This month. */
  premiumCharged: number;
  premiumCost: number;
  basicCost: number;
};

export async function people(): Promise<PersonRow[]> {
  const inviter = alias(users, 'inviter');
  const [rows, spend] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        balanceMicros: users.balanceMicros,
        invitedBy: inviter.name,
        joined: users.createdAt,
        deletedAt: users.deletedAt,
        exempt: users.billingExempt,
      })
      .from(users)
      .leftJoin(inviter, eq(inviter.id, users.invitedBy))
      .orderBy(desc(users.createdAt)),
    db
      .select({
        userId: aiCalls.userId,
        premiumCharged: sum(aiCalls.chargedMicros, sql`${aiCalls.tier} = 'premium'`),
        premiumCost: sum(aiCalls.costMicros, sql`${aiCalls.tier} = 'premium'`),
        basicCost: sum(aiCalls.costMicros, sql`${aiCalls.tier} = 'basic'`),
      })
      .from(aiCalls)
      .where(gte(aiCalls.at, startOfUtcMonth()))
      .groupBy(aiCalls.userId),
  ]);
  const byUser = new Map(spend.map((s) => [s.userId, s]));
  return rows.map((r) => {
    const s = byUser.get(r.id);
    return {
      id: r.id,
      name: r.name,
      email: r.email,
      balanceMicros: r.balanceMicros,
      invitedBy: r.invitedBy,
      joined: r.joined,
      deleted: !!r.deletedAt,
      exempt: r.exempt,
      premiumCharged: Number(s?.premiumCharged ?? 0),
      premiumCost: Number(s?.premiumCost ?? 0),
      basicCost: Number(s?.basicCost ?? 0),
    };
  });
}

export type MonthTotals = {
  topUps: number;
  /** Negative: refunds and disputes taken back. */
  refunds: number;
  charges: number;
  cost: { premium: number; basic: number; admin: number };
  /** What premium use earned over its cost. */
  margin: number;
};

export async function monthTotals(): Promise<MonthTotals> {
  const since = startOfUtcMonth();
  const [[money], [calls]] = await Promise.all([
    db
      .select({
        topUps: sum(ledger.micros, sql`${ledger.kind} = 'topup'`),
        refunds: sum(ledger.micros, sql`${ledger.kind} = 'refund'`),
      })
      .from(ledger)
      .where(gte(ledger.at, since)),
    db
      .select({
        charges: sum(aiCalls.chargedMicros),
        premium: sum(aiCalls.costMicros, sql`${aiCalls.tier} = 'premium'`),
        basic: sum(aiCalls.costMicros, sql`${aiCalls.tier} = 'basic'`),
        admin: sum(aiCalls.costMicros, sql`${aiCalls.tier} = 'admin'`),
      })
      .from(aiCalls)
      .where(gte(aiCalls.at, since)),
  ]);
  const charges = Number(calls.charges);
  const premium = Number(calls.premium);
  return {
    topUps: Number(money.topUps),
    refunds: Number(money.refunds),
    charges,
    cost: { premium, basic: Number(calls.basic), admin: Number(calls.admin) },
    margin: charges - premium,
  };
}

/**
 * The company behind a model id: 'gateway:microsoft/mai-transcribe-2' is
 * microsoft, 'anthropic/claude-haiku-4.5' anthropic, 'cartesia:sonic-3.6:<voice>'
 * cartesia, a bare direct provider ('soniox') itself.
 */
export const providerOf = (model: string) => model.replace(/^gateway:/, '').split(/[/:]/)[0];

export type ProviderMonth = {
  month: string;
  provider: string;
  costMicros: number;
  estimatedMicros: number;
  calls: number;
};

/** Cost by provider by month, newest month first, over the last six months. */
export async function costByProvider(): Promise<ProviderMonth[]> {
  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const month = sql<string>`to_char(date_trunc('month', ${aiCalls.at} at time zone 'UTC'), 'YYYY-MM')`;
  const rows = await db
    .select({
      month,
      model: aiCalls.model,
      cost: sum(aiCalls.costMicros),
      estimated: sum(aiCalls.costMicros, sql`${aiCalls.estimated}`),
      calls: sql<number>`count(*)::int`,
    })
    .from(aiCalls)
    .where(gte(aiCalls.at, since))
    .groupBy(month, aiCalls.model);

  const out = new Map<string, ProviderMonth>();
  for (const r of rows) {
    const provider = providerOf(r.model);
    const key = `${r.month}|${provider}`;
    const p = out.get(key) ?? {
      month: r.month,
      provider,
      costMicros: 0,
      estimatedMicros: 0,
      calls: 0,
    };
    p.costMicros += Number(r.cost);
    p.estimatedMicros += Number(r.estimated);
    p.calls += r.calls;
    out.set(key, p);
  }
  return [...out.values()].sort(
    (a, b) => b.month.localeCompare(a.month) || b.costMicros - a.costMicros,
  );
}
