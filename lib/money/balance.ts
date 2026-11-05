import 'server-only';
import { eq, getTableName, sql } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { db, type Tx } from '@/lib/db';
import { users } from '@/lib/db/schema';

// A person's credit is worked out from the rows, never kept as a running
// number nudged on every write (code-quality 22): money in is the ledger
// (top-ups, invite grants, refunds, adjustments), money out is what each call
// charged (ai_calls). Every screen, /admin and every charge check reads it
// here. users.balance_micros was that running number until 2026-11-05; it
// agreed with the rows for everyone when this replaced it, and was dropped
// (drizzle/0001).

/**
 * Someone's balance in micro-dollars, as a SQL expression, for a select, a
 * returning or a where. `userId` is the person's id, or a column holding it
 * (`users.id`) when it is worked out for every row.
 *
 * Written as plain SQL with its own table aliases: drizzle leaves column names
 * unqualified in a one-table select or a returning, where a bare "id" inside
 * the subquery would be the ledger's own id, not the person's.
 */
export function balance(userId: PgColumn | string) {
  const who =
    typeof userId === 'string'
      ? sql`${userId}::uuid`
      : sql`${sql.identifier(getTableName(userId.table))}.${sql.identifier(userId.name)}`;
  return sql<number>`(coalesce((select sum(m.micros) from ledger m where m.user_id = ${who}), 0)
    - coalesce((select sum(c.charged_micros) from ai_calls c where c.user_id = ${who}), 0))::bigint`.mapWith(
    Number,
  );
}

/** Someone's balance now, read inside `q` when a write has just moved it. */
export async function balanceOf(userId: string, q: Tx | typeof db = db): Promise<number> {
  const [row] = await q
    .select({ micros: balance(users.id) })
    .from(users)
    .where(eq(users.id, userId));
  return row?.micros ?? 0;
}
