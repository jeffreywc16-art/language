import 'server-only';
import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { ledger } from '@/lib/db/schema';

/**
 * Whether this Checkout session's top-up is already on their balance. The
 * webhook keys the ledger row by session id (lib/stripe/decide.ts), so when it
 * beat them back from Stripe the credit page can say so instead of waiting
 * for a rise that already happened.
 */
export async function toppedUp(userId: string, sessionId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: ledger.id })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), eq(ledger.kind, 'topup'), eq(ledger.ref, sessionId)));
  return !!row;
}
