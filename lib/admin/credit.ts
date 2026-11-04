import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { ledger, users } from '@/lib/db/schema';
import { badRequest, notFound } from '@/lib/http';

/**
 * A manual grant or correction from /admin (also how a won dispute is put
 * back): a ledger row and the balance move together, for someone who is
 * still here.
 */
export async function adjustCredit(userId: string, micros: number, note: string) {
  if (!Number.isInteger(micros) || micros === 0)
    throw badRequest('Amount must be a whole number of micro-dollars');
  await db.transaction(async (tx) => {
    const moved = await tx
      .update(users)
      .set({ balanceMicros: sql`${users.balanceMicros} + ${micros}` })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .returning({ id: users.id });
    if (!moved.length) throw notFound('No such person');
    await tx
      .insert(ledger)
      .values({ userId, micros, kind: 'adjust', ref: randomUUID(), note: note.slice(0, 300) });
  });
}
