import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { clips } from '@/lib/db/schema';
import { route } from '@/lib/auth/wrap';
import { found } from '@/lib/http';
import { readBlob } from '@/lib/blob';

// Plays a bake-off clip back. Admin only: it is Jack's voice.
export const GET = route<{ id: string }>(
  async (_req, { params }) => {
    const [clip] = await db.select().from(clips).where(eq(clips.id, params.id));
    const { audioPath, mime } = found(clip, 'No such clip');
    return new Response(new Uint8Array(await readBlob(audioPath)), {
      headers: { 'Content-Type': mime, 'Cache-Control': 'private, max-age=3600' },
    });
  },
  { admin: true },
);
