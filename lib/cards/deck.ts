import 'server-only';
import { and, asc, eq, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { cards } from '@/lib/db/schema';
import { found } from '@/lib/http';
import { nextReview } from '@/lib/cards/ladder';

// A person's deck in one language, always read through its owner. Removed
// cards stay in the table (with their attempts) but never come up again.

export type Card = typeof cards.$inferSelect;
/** New cards per sitting, after everything due; each is asked about three times. */
export const NEW_PER_SITTING = 6;

const mine = (userId: string, code: string) =>
  and(eq(cards.userId, userId), eq(cards.language, code), isNull(cards.removedAt));

export async function cardOf(userId: string, id: string): Promise<Card> {
  const [c] = await db
    .select()
    .from(cards)
    .where(and(eq(cards.id, id), eq(cards.userId, userId)));
  return found(c, 'No such card');
}

export async function unseenCount(userId: string, code: string): Promise<number> {
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(cards)
    .where(and(mine(userId, code), isNull(cards.dueAt)));
  return n;
}

/** Everything due, oldest first, then the next new cards in deck order. */
export async function sitting(userId: string, code: string): Promise<Card[]> {
  const due = await db
    .select()
    .from(cards)
    .where(and(mine(userId, code), isNotNull(cards.dueAt), lte(cards.dueAt, new Date())))
    .orderBy(asc(cards.dueAt), asc(cards.rank));
  const fresh = await db
    .select()
    .from(cards)
    .where(and(mine(userId, code), isNull(cards.dueAt)))
    .orderBy(asc(cards.rank))
    .limit(NEW_PER_SITTING);
  return [...due, ...fresh];
}

/** The whole deck for the deck screen. */
export async function deck(userId: string, code: string): Promise<Card[]> {
  return db.select().from(cards).where(mine(userId, code)).orderBy(asc(cards.rank));
}

/**
 * A card finished for today: up the ladder if it went clean, else again
 * tomorrow. `from` is the step the sitting saw: a review sent again (a retry
 * after no answer) finds the card already moved from it and moves nothing, so
 * the schedule moves once per answer (code-quality 21).
 */
export async function review(
  user: { id: string; timeZone: string },
  id: string,
  clean: boolean,
  from: number,
) {
  const c = await cardOf(user.id, id);
  if (c.step !== from) return;
  const next = nextReview(c.step, clean, user.timeZone);
  await db
    .update(cards)
    .set({ step: next.step, dueAt: next.dueAt, seenAt: new Date() })
    .where(and(eq(cards.id, c.id), eq(cards.step, from)));
}

export async function removeCard(userId: string, id: string) {
  const c = await cardOf(userId, id);
  await db.update(cards).set({ removedAt: new Date() }).where(eq(cards.id, c.id));
}

/** Every phrase in their deck, for the checker to listen for (lib/speech/stt says why). */
export async function phrasesOf(userId: string, code: string): Promise<string[]> {
  const rows = await db
    .select({ phrase: cards.phrase })
    .from(cards)
    .where(mine(userId, code))
    .orderBy(asc(cards.rank));
  return [
    ...new Set(
      rows.map((r) => r.phrase.replace(/[.?!…,;:。！？，、]/g, '').trim()).filter(Boolean),
    ),
  ];
}

/** Where a card stands, for grouping the deck screen. */
export function standing(c: Pick<Card, 'dueAt' | 'step'>): 'new' | 'learning' | 'solid' {
  if (!c.dueAt) return 'new';
  return c.step >= 3 ? 'solid' : 'learning';
}
