import { clipOf, keepRun, type ClipRun } from '@/lib/admin/clips';
import { route } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { readBlob } from '@/lib/blob';
import { isTranscriber } from '@/lib/ai/catalog';
import { LANGUAGES } from '@/lib/languages';
import { hear } from '@/lib/speech/stt';
import type { Bill } from '@/lib/money/math';

export const maxDuration = 120;

// One transcriber on one clip (ported from Echo); the result is kept on the
// clip. Admin tool, so the call is recorded but nobody is charged.
export const POST = route<{ id: string }>(
  async (req, { user, params }) => {
    const { transcriber } = (await req.json()) as { transcriber?: string };
    if (!isTranscriber(transcriber)) throw badRequest('Unknown transcriber');
    const clip = await clipOf(params.id);
    const bytes = await readBlob(clip.audioPath);
    const bill: Bill = { userId: user.id, requestId: null, tier: 'admin', exempt: true, markup: 1 };

    // A transcriber failing is a result worth seeing next to the others, not an error.
    const t0 = Date.now();
    let result: ClipRun;
    try {
      const text = await hear(bill, transcriber!, bytes, clip.mime, {
        languages: LANGUAGES.map((l) => l.code),
        job: 'bakeoff',
      });
      result = { text, ms: Date.now() - t0 };
    } catch (e) {
      result = { text: '', ms: Date.now() - t0, error: e instanceof Error ? e.message : String(e) };
    }

    await keepRun(clip.id, transcriber!, result);
    return Response.json(result);
  },
  { admin: true },
);
