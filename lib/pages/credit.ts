import 'server-only';
import { and, eq, gte } from 'drizzle-orm';
import { db } from '@/lib/db';
import { ledger } from '@/lib/db/schema';

/**
 * Whether a top-up landed in the last few minutes. Stripe's page sends them
 * back to /credit?paid=1, and the webhook sometimes beats them there; then the
 * balance never "rises" while they watch, so the page says it's done instead
 * of waiting.
 */
export async function toppedUpLately(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: ledger.id })
    .from(ledger)
    .where(
      and(
        eq(ledger.userId, userId),
        eq(ledger.kind, 'topup'),
        gte(ledger.at, new Date(Date.now() - 10 * 60_000)),
      ),
    );
  return !!row;
}
