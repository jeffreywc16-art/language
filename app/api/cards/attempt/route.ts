import { route } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { checkAnswer } from '@/lib/cards/attempt';

export const maxDuration = 60;

// Their answer to one card (lib/cards/attempt.ts). A silent answer is simply wrong.
export const POST = route(async (req, { user }) => {
  const form = await req.formData();
  const audio = form.get('audio');
  const cardId = String(form.get('cardId') ?? '');
  if (!cardId) throw badRequest('Which card?');
  if (!(audio instanceof Blob) || audio.size === 0) return Response.json({ text: '', ok: false });
  return Response.json(await checkAnswer(user, cardId, audio));
});
