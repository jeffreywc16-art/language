import 'server-only';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { ModelMessage } from 'ai';
import { db } from '@/lib/db';
import { conversations, turns } from '@/lib/db/schema';
import { found } from '@/lib/http';

// A conversation is one sitting in one language, always read through its
// owner. Opening the app picks up the last one if it was active in the past
// half hour; otherwise a new one starts on a tap.

export const RESUME_MS = 30 * 60_000;
/** How many recent turns the partner sees; older ones fall away. */
const HISTORY_TURNS = 40;

export type Conversation = typeof conversations.$inferSelect;
export type Turn = typeof turns.$inferSelect;

/** Their conversation, or 404 (the same answer for "not yours" and "not there"). */
export async function conversationOf(userId: string, id: string): Promise<Conversation> {
  const [c] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
  return found(c, 'No such conversation');
}

export async function turnsOf(conversationId: string): Promise<Turn[]> {
  return db
    .select()
    .from(turns)
    .where(eq(turns.conversationId, conversationId))
    .orderBy(asc(turns.at));
}

/** The latest conversation in one of their languages, if still warm. */
export async function resumable(userId: string, languages: string[]) {
  if (!languages.length) return null;
  const [c] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.userId, userId), inArray(conversations.language, languages)))
    .orderBy(desc(conversations.lastTurnAt))
    .limit(1);
  if (!c) return null;
  return { conversation: c, warm: Date.now() - c.lastTurnAt.getTime() <= RESUME_MS };
}

export async function startConversation(userId: string, language: string): Promise<Conversation> {
  const [c] = await db.insert(conversations).values({ userId, language }).returning();
  return c;
}

export async function touch(conversationId: string) {
  await db
    .update(conversations)
    .set({ lastTurnAt: new Date() })
    .where(eq(conversations.id, conversationId));
}

/** The hidden nudge that has the partner open a conversation. */
export const OPENER = '[app] They just opened the app. Start the conversation.';

/** The conversation as the partner sees it. */
export function historyMessages(rows: Turn[]): ModelMessage[] {
  const msgs: ModelMessage[] = rows
    .slice(-HISTORY_TURNS)
    .map((t) =>
      t.role === 'partner'
        ? { role: 'assistant' as const, content: t.text }
        : { role: 'user' as const, content: t.text },
    );
  // The partner opened, so history starts with its line; models want a user turn first.
  if (msgs[0]?.role === 'assistant') msgs.unshift({ role: 'user', content: OPENER });
  return msgs;
}
