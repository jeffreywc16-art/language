import 'server-only';
import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { cardAttempts, conversations, turns } from '@/lib/db/schema';
import { found, notFound } from '@/lib/http';

// Where one of their own recordings is stored. The path is never trusted from
// the client: the row that owns the recording is loaded through its owner
// first, so someone else's id is a 404.

export async function recordingOf(userId: string, kind: string, id: string): Promise<string> {
  let path: string | null;
  if (kind === 'turns') {
    const [row] = await db
      .select({ path: turns.audioPath })
      .from(turns)
      .innerJoin(conversations, eq(conversations.id, turns.conversationId))
      .where(and(eq(turns.id, id), eq(conversations.userId, userId)));
    path = found(row).path;
  } else if (kind === 'attempts') {
    const [row] = await db
      .select({ path: cardAttempts.audioPath })
      .from(cardAttempts)
      .where(and(eq(cardAttempts.id, id), eq(cardAttempts.userId, userId)));
    path = found(row).path;
  } else throw notFound();
  if (!path) throw notFound('No recording');
  return path;
}
