import 'server-only';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { clips } from '@/lib/db/schema';
import { found } from '@/lib/http';

// The bake-off's clips (ported from Echo): Jack talking the way he talks, kept
// so every transcriber hears exactly the same audio. Admin only; the table
// has no owner, so nothing here is scoped to a person.

export type ClipRun = { text: string; ms: number; error?: string };

export const allClips = () => db.select().from(clips).orderBy(desc(clips.at));

export async function addClip(clip: {
  id: string;
  audioPath: string;
  mime: string;
  seconds: number | null;
}) {
  await db.insert(clips).values(clip);
}

/** The clip, or a 404. */
export async function clipOf(id: string) {
  const [row] = await db.select().from(clips).where(eq(clips.id, id));
  return found(row, 'No such clip');
}

/** Keeps one transcriber's run on the clip; jsonb_set so parallel runs don't overwrite each other. */
export async function keepRun(id: string, transcriber: string, run: ClipRun) {
  await db
    .update(clips)
    .set({
      results: sql`jsonb_set(${clips.results}, ARRAY[${transcriber}]::text[], ${JSON.stringify(run)}::jsonb)`,
    })
    .where(eq(clips.id, id));
}
