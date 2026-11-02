import 'server-only';
import { inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { conversations } from '@/lib/db/schema';
import { listKeys, putBytes, remove } from '@/lib/r2';
import { RESUME_MS } from '@/lib/talk/conversations';
import { DUE_PREFIX, markerPath, nextDue, parseMarker, type Marker } from './due';

// The memory cron's markers (lib/memory/due.ts says why), kept in the private
// file store (lib/r2.ts). They break the "paths start with the user id" rule
// on purpose: the cron has to list them all at once, and they hold nothing but
// a conversation id and a time.

/** Asks the cron to look at this conversation once it is due. Production only: only production runs crons. */
export async function watch(conversationId: string, dueAt: number) {
  if (process.env.VERCEL_ENV !== 'production') return;
  await putBytes(markerPath(conversationId, dueAt), new TextEncoder().encode('1'), 'text/plain');
}

export async function watched(): Promise<Marker[]> {
  const keys = await listKeys(DUE_PREFIX);
  return keys.map(parseMarker).filter((m): m is Marker => m !== null);
}

/** After a sweep: due markers for conversations still going are moved to their new end, the rest dropped. */
export async function rewatch(due: Marker[]) {
  if (!due.length) return;
  const rows = await db
    .select({
      id: conversations.id,
      lastTurnAt: conversations.lastTurnAt,
      memorizedAt: conversations.memorizedAt,
    })
    .from(conversations)
    .where(
      inArray(
        conversations.id,
        due.map((m) => m.conversationId),
      ),
    );
  const now = Date.now();
  for (const m of due) {
    const next = nextDue(
      rows.find((r) => r.id === m.conversationId),
      now,
      RESUME_MS,
    );
    if (next) await watch(m.conversationId, next);
  }
  await Promise.all(due.map((m) => remove(m.pathname)));
}
