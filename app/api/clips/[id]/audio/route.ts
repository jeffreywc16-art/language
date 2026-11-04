import { clipOf } from '@/lib/admin/clips';
import { route } from '@/lib/auth/wrap';
import { readBlob } from '@/lib/blob';

// Plays a bake-off clip back. Admin only: it is Jack's voice.
export const GET = route<{ id: string }>(
  async (_req, { params }) => {
    const { audioPath, mime } = await clipOf(params.id);
    return new Response(new Uint8Array(await readBlob(audioPath)), {
      headers: { 'Content-Type': mime, 'Cache-Control': 'private, max-age=3600' },
    });
  },
  { admin: true },
);
