import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { ledger } from '@/lib/db/schema';
import type { LedgerEntry } from '@/lib/stripe/decide';

// Writes a Stripe-driven ledger row, once; the balance is worked out from the
// rows (lib/money/balance.ts). The (kind, ref) unique index turns a replayed
// webhook into a no-op.

/** Who a payment belongs to, from its top-up row. */
async function ownerOf(paymentIntent: string | null): Promise<string | null> {
  if (!paymentIntent) return null;
  const [row] = await db
    .select({ userId: ledger.userId })
    .from(ledger)
    .where(and(eq(ledger.kind, 'topup'), eq(ledger.paymentIntent, paymentIntent)));
  return row?.userId ?? null;
}

/** What has already been refunded on a payment (negative micros). */
export async function refundedOn(paymentIntent: string | null): Promise<number> {
  if (!paymentIntent) return 0;
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${ledger.micros}), 0)` })
    .from(ledger)
    .where(and(eq(ledger.kind, 'refund'), eq(ledger.paymentIntent, paymentIntent)));
  return Number(row.total);
}

/** Returns false if there was nothing to do (a replay, or a payment we don't know). */
export async function apply(entry: LedgerEntry): Promise<boolean> {
  const userId = entry.userId ?? (await ownerOf(entry.paymentIntent));
  if (!userId) return false;
  const inserted = await db
    .insert(ledger)
    .values({
      userId,
      micros: entry.micros,
      kind: entry.kind,
      ref: entry.ref,
      paymentIntent: entry.paymentIntent,
    })
    .onConflictDoNothing()
    .returning({ id: ledger.id });
  return inserted.length > 0;
}
