import { db } from '@/lib/db';
import { clips } from '@/lib/db/schema';
import { route } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { recordingPath, writeBlob } from '@/lib/blob';

export const maxDuration = 60;

// A bake-off clip (ported from Echo): Jack talking the way he talks, kept so
// every transcriber hears exactly the same audio.
export const POST = route(
  async (req, { user }) => {
    const form = await req.formData();
    const audio = form.get('audio');
    const seconds = Math.round(Number(form.get('seconds') ?? 0)) || null;
    if (!(audio instanceof Blob) || audio.size === 0) throw badRequest('No audio');
    const id = crypto.randomUUID();
    const mime = audio.type || 'audio/wav';
    const path = await writeBlob(
      recordingPath(user.id, 'clips', id),
      new Uint8Array(await audio.arrayBuffer()),
      mime,
    );
    await db.insert(clips).values({ id, audioPath: path, mime, seconds });
    return Response.json({ id });
  },
  { admin: true },
);
