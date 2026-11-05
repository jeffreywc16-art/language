import 'server-only';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { ledger, users } from '@/lib/db/schema';
import { badRequest, notFound } from '@/lib/http';

/**
 * A manual grant or correction from /admin (also how a won dispute is put
 * back): a ledger row and the balance move together, for someone who is
 * still here. `key` is the form's one key for this adjustment: sent again
 * (a Save retried after no answer), it finds its ledger row already there and
 * moves nothing, since (kind, ref) is unique.
 */
export async function adjustCredit(userId: string, micros: number, note: string, key: string) {
  if (!Number.isInteger(micros) || micros === 0)
    throw badRequest('Amount must be a whole number of micro-dollars');
  if (typeof key !== 'string' || !key || key.length > 100) throw badRequest('Missing key');
  await db.transaction(async (tx) => {
    const [first] = await tx
      .insert(ledger)
      .values({ userId, micros, kind: 'adjust', ref: key, note: note.slice(0, 300) })
      .onConflictDoNothing()
      .returning({ id: ledger.id });
    if (!first) return;
    const moved = await tx
      .update(users)
      .set({ balanceMicros: sql`${users.balanceMicros} + ${micros}` })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .returning({ id: users.id });
    if (!moved.length) throw notFound('No such person');
  });
}
