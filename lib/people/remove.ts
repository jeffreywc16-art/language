import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
  accounts,
  cardAttempts,
  cards,
  conversations,
  invites,
  userLanguages,
  users,
} from '@/lib/db/schema';
import { deleteAllOf } from '@/lib/blob';

// Deleting an account: everything they said and made goes, including every
// recording under their prefix. The row stays, anonymized, so the money
// history (ledger, ai_calls) stays whole. Coming back needs a new invite.

export async function deleteAccount(userId: string) {
  await deleteAllOf(userId);
  await db.transaction(async (tx) => {
    await tx.delete(cardAttempts).where(eq(cardAttempts.userId, userId));
    await tx.delete(cards).where(eq(cards.userId, userId));
    await tx.delete(conversations).where(eq(conversations.userId, userId)); // turns cascade
    await tx.delete(userLanguages).where(eq(userLanguages.userId, userId));
    await tx.delete(accounts).where(eq(accounts.userId, userId));
    await tx
      .update(invites)
      .set({ revokedAt: new Date() })
      .where(and(eq(invites.createdBy, userId), isNull(invites.usedAt), isNull(invites.revokedAt)));
    await tx
      .update(users)
      .set({
        email: `deleted-${userId}`,
        name: '',
        callName: '',
        image: null,
        memory: '',
        prefs: {},
        deletedAt: new Date(),
      })
      .where(eq(users.id, userId));
  });
}
