import { route } from '@/lib/auth/wrap';
import { readBlob } from '@/lib/blob';
import { recordingOf } from '@/lib/people/recordings';

// Plays back one of their own recordings (lib/people/recordings.ts checks it's theirs).
export const GET = route<{ kind: string; id: string }>(async (_req, { user, params }) => {
  const path = await recordingOf(user.id, params.kind, params.id);
  return new Response(new Uint8Array(await readBlob(path)), {
    headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=3600' },
  });
});
