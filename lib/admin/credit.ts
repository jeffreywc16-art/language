import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { ledger, users } from '@/lib/db/schema';
import { badRequest, notFound } from '@/lib/http';

/**
 * A manual grant or correction from /admin (also how a won dispute is put
 * back): a ledger row, for someone who is still here; the balance is worked
 * out from it (lib/money/balance.ts). `key` is the form's one key for this adjustment: sent again
 * (a Save retried after no answer), it finds its ledger row already there and
 * moves nothing, since (kind, ref) is unique.
 */
export async function adjustCredit(userId: string, micros: number, note: string, key: string) {
  if (!Number.isInteger(micros) || micros === 0)
    throw badRequest('Amount must be a whole number of micro-dollars');
  if (typeof key !== 'string' || !key || key.length > 100) throw badRequest('Missing key');
  const [here] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));
  if (!here) throw notFound('No such person');
  await db
    .insert(ledger)
    .values({ userId, micros, kind: 'adjust', ref: key, note: note.slice(0, 300) })
    .onConflictDoNothing();
}
