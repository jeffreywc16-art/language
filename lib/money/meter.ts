import 'server-only';
import { after } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { aiCalls, users } from '@/lib/db/schema';
import { estimateUsd, type Units } from '@/lib/ai/prices';
import { chargeFor, usdToMicros, type Bill } from '@/lib/money/math';
import { balance } from '@/lib/money/balance';
import { autoTopUpIfLow } from '@/lib/stripe/auto';
import { AUTO_BELOW_MICROS } from '@/lib/stripe/decide';

// The one place a call to the outside world is recorded and paid for. Every
// provider call runs through metered(): its row in ai_calls (failures
// included: Vercel's logs don't live long enough to learn later why a turn
// went quiet), whose charged_micros is the person's charge: their balance is
// worked out from it (lib/money/balance.ts).

export type Measured<T> = {
  value: T;
  /** What the provider says it cost, in USD (the gateway does). */
  costUsd?: number;
  units?: Units;
};

/** The gateway's reported cost for a call, if it came back. */
export function gatewayCost(meta: unknown): number | undefined {
  const raw = (meta as { gateway?: { cost?: unknown } } | undefined)?.gateway?.cost;
  const usd = typeof raw === 'string' ? Number(raw) : typeof raw === 'number' ? raw : NaN;
  return Number.isFinite(usd) ? usd : undefined;
}

export async function metered<T>(
  bill: Bill,
  job: string,
  model: string,
  run: () => Promise<Measured<T>>,
): Promise<T> {
  const started = Date.now();
  try {
    const out = await run();
    await record(bill, job, model, started, out);
    return out.value;
  } catch (e) {
    await record(bill, job, model, started, null, e).catch(() => {});
    throw e;
  }
}

async function record(
  bill: Bill,
  job: string,
  model: string,
  started: number,
  out: Measured<unknown> | null,
  error?: unknown,
) {
  const reason = error
    ? (error instanceof Error ? error.message : String(error)).slice(0, 500)
    : null;
  if (error)
    console.error(`[ai] ${job} ${model} failed after ${Date.now() - started}ms: ${reason}`);
  // A failed call is charged only what the gateway says it billed; otherwise nothing.
  const estimated = !!out && out.costUsd === undefined;
  const costUsd = out ? (out.costUsd ?? estimateUsd(model, out.units ?? {})) : 0;
  const costMicros = usdToMicros(costUsd);
  const charged = bill.userId ? chargeFor(costMicros, bill) : 0;
  await db.insert(aiCalls).values({
    userId: bill.userId,
    requestId: bill.requestId,
    job,
    model,
    tier: bill.tier,
    ok: !error,
    reason,
    ms: Date.now() - started,
    costMicros,
    chargedMicros: charged,
    estimated,
    units: (out?.units as Record<string, number>) ?? null,
  });
  if (!(charged > 0 && bill.userId)) return;
  const userId = bill.userId;
  const [now] = await db
    .select({ balance: balance(users.id), prefs: users.prefs })
    .from(users)
    .where(eq(users.id, userId));
  // Credit just ran low for someone with auto top-up on: add $10 after the response.
  if (now?.prefs.autoTopUp && now.balance < AUTO_BELOW_MICROS)
    after(() => autoTopUpIfLow(userId).catch((e) => console.error('[auto top-up]', userId, e)));
}
