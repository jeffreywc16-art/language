import 'server-only';
import { after } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { aiCalls, users } from '@/lib/db/schema';
import { estimateUsd, type Units } from '@/lib/ai/prices';
import { chargeFor, usdToMicros, type Bill } from '@/lib/money/math';
import { AUTO_BELOW_MICROS, autoTopUpIfLow } from '@/lib/stripe/auto';

// The one place a call to the outside world is recorded and paid for. Every
// provider call runs through metered(): its row in ai_calls (failures
// included: Vercel's logs don't live long enough to learn later why a turn
// went quiet) and the person's charge land in one transaction.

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
  const low = await db.transaction(async (tx) => {
    await tx.insert(aiCalls).values({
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
    if (!(charged > 0 && bill.userId)) return false;
    const [after] = await tx
      .update(users)
      .set({ balanceMicros: sql`${users.balanceMicros} - ${charged}` })
      .where(eq(users.id, bill.userId))
      .returning({ balance: users.balanceMicros, prefs: users.prefs });
    return !!after?.prefs.autoTopUp && after.balance < AUTO_BELOW_MICROS;
  });
  // Credit just ran low for someone with auto top-up on: add $10 after the response.
  if (low && bill.userId) {
    const userId = bill.userId;
    after(() => autoTopUpIfLow(userId).catch((e) => console.error('[auto top-up]', userId, e)));
  }
}
