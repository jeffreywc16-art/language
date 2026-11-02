import 'server-only';
import { inArray } from 'drizzle-orm';
import { del, list, put } from '@vercel/blob';
import { db } from '@/lib/db';
import { conversations } from '@/lib/db/schema';
import { RESUME_MS } from '@/lib/talk/conversations';
import { DUE_PREFIX, markerPath, nextDue, parseMarker, type Marker } from './due';

// The memory cron's markers (lib/memory/due.ts says why), kept in the private
// Blob store. They break the "paths start with the user id" rule on purpose:
// the cron has to list them all at once, and they hold nothing but a
// conversation id and a time.

/** Asks the cron to look at this conversation once it is due. Production only: only production runs crons. */
export async function watch(conversationId: string, dueAt: number) {
  if (process.env.VERCEL_ENV !== 'production') return;
  await put(markerPath(conversationId, dueAt), '1', {
    access: 'private',
    contentType: 'text/plain',
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

export async function watched(): Promise<Marker[]> {
  const out: Marker[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: DUE_PREFIX, cursor, limit: 1000 });
    for (const b of page.blobs) {
      const m = parseMarker(b.pathname);
      if (m) out.push(m);
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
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
  await del(due.map((m) => m.pathname));
}
