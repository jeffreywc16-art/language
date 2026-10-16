import { route } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { hintsFor, isLanguage } from '@/lib/languages';
import { breathOf, learningOf } from '@/lib/people/learning';
import { billFor } from '@/lib/money/tier';
import { hearWithBackup } from '@/lib/speech/stt';
import { unseenCount } from '@/lib/cards/deck';
import { BATCH, REFILL_BELOW, writeCards } from '@/lib/cards/writer';

export const maxDuration = 300;

// Writes cards: the next batch when unseen cards run low, or the card(s) for
// something they want to be able to say, typed (JSON) or said (a clip). A
// route, not an action, because a batch can take a minute or two.
export const POST = route(async (req, { user }) => {
  const spoken = req.headers.get('content-type')?.includes('multipart/form-data');
  const form = spoken ? await req.formData() : null;
  const json = spoken ? null : ((await req.json()) as { lang?: string; want?: string });
  const lang = String(form?.get('lang') ?? json?.lang ?? '');
  const learning = await learningOf(user.id);
  if (!isLanguage(lang) || !learning.some((l) => l.code === lang))
    throw badRequest('Not one of your languages');

  const { stack, bill } = await billFor(user, 'answer');
  let want = json?.want?.trim().slice(0, 300);
  const audio = form?.get('audio');
  if (audio instanceof Blob && audio.size > 0) {
    const heard = await hearWithBackup(
      bill,
      stack.transcriber,
      stack.transcriberBackup,
      new Uint8Array(await audio.arrayBuffer()),
      audio.type || 'audio/wav',
      {
        hints: hintsFor(breathOf(user, learning)),
      },
    );
    want = heard.text.trim().slice(0, 300);
    if (!want) throw badRequest('Nothing heard');
  }

  const unseen = await unseenCount(user.id, lang);
  if (!want && unseen >= REFILL_BELOW) return Response.json({ added: 0, unseen });
  const added = await writeCards(
    user,
    lang,
    stack,
    bill,
    want ? { kind: 'asked', want } : { kind: 'batch', n: BATCH },
  );
  return Response.json({ added, unseen: unseen + added, tier: stack.tier });
});
