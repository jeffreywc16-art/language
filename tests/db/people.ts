import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { aiCalls, cards, conversations, invites, ledger, turns, users } from '@/lib/db/schema';
import { userFields, type User } from '@/lib/people/user';

// Throwaway people in blethery_test, removed again after each file.

const made: string[] = [];

/** A throwaway person; `credit` starts them with that much, as a ledger row like any other. */
export async function person({
  credit = 0,
  ...over
}: Partial<typeof users.$inferInsert> & { credit?: number } = {}): Promise<User> {
  const [{ id }] = await db
    .insert(users)
    .values({
      email: `test-${randomUUID()}@example.com`,
      name: 'Test Person',
      onboardedAt: new Date(),
      ...over,
    })
    .returning({ id: users.id });
  made.push(id);
  if (credit)
    await db
      .insert(ledger)
      .values({ userId: id, micros: credit, kind: 'adjust', ref: randomUUID() });
  const [u] = await db.select(userFields).from(users).where(eq(users.id, id));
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

export { balanceOf } from '@/lib/money/balance';
