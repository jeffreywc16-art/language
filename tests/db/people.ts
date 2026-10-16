import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { aiCalls, cards, conversations, invites, ledger, turns, users } from '@/lib/db/schema';

// Throwaway people in blethery_test, removed again after each file.

const made: string[] = [];

export async function person(over: Partial<typeof users.$inferInsert> = {}) {
  const [u] = await db
    .insert(users)
    .values({
      email: `test-${randomUUID()}@example.com`,
      name: 'Test Person',
      onboardedAt: new Date(),
      ...over,
    })
    .returning();
  made.push(u.id);
  return u;
}

export async function talkFor(userId: string) {
  const [c] = await db.insert(conversations).values({ userId, language: 'fr' }).returning();
  const [t] = await db
    .insert(turns)
    .values({
      conversationId: c.id,
      role: 'user',
      text: 'bonjour',
      audioPath: `${userId}/turns/x.wav`,
    })
    .returning();
  const [card] = await db
    .insert(cards)
    .values({
      userId,
      language: 'fr',
      rank: 1,
      phrase: 'Je comprends pas.',
      cue: "I don't understand",
      cueLanguage: 'en',
    })
    .returning();
  return { conversation: c, turn: t, card };
}

export async function cleanUp() {
  if (!made.length) return;
  await db.delete(aiCalls).where(inArray(aiCalls.userId, made));
  await db.delete(ledger).where(inArray(ledger.userId, made));
  await db.delete(invites).where(inArray(invites.createdBy, made));
  await db.delete(users).where(inArray(users.id, made));
  made.length = 0;
}

export const balanceOf = async (id: string) =>
  (await db.select({ b: users.balanceMicros }).from(users).where(eq(users.id, id)))[0].b;
