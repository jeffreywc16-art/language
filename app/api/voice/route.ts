import { route } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { isLanguage, languageOf } from '@/lib/languages';
import type { VoicePick } from '@/lib/ai/prefs';
import { billFor } from '@/lib/money/tier';
import { speak } from '@/lib/speech/tts';

export const maxDuration = 60;

// One line (or one sentence) in this person's voice for the language. Only
// Jack may audition another voice (`pick`, on /bakeoff); everyone else gets
// the voice their tier and choices give them.
export const POST = route(async (req, { user }) => {
  const body = (await req.json()) as { text?: string; lang?: string; pick?: VoicePick };
  const text = (body.text ?? '').trim().slice(0, 1500);
  if (!text) throw badRequest('Nothing to say');
  if (!isLanguage(body.lang)) throw badRequest('Unknown language');
  const lang = languageOf(body.lang);
  const { stack, bill } = await billFor(user, 'other');
  const pick = user.isAdmin && body.pick ? body.pick : stack.voice(lang);
  const { data, mime } = await speak(bill, text, lang, pick);
  return new Response(new Uint8Array(data), {
    headers: { 'Content-Type': mime, 'Cache-Control': 'no-store', 'X-Tier': stack.tier },
  });
});
