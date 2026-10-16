import 'server-only';
import { generateSpeech } from 'ai';
import { gateway } from '@/lib/ai/gateway';
import type { VoicePick } from '@/lib/ai/prefs';
import { gatewayCost, metered } from '@/lib/money/meter';
import type { Bill } from '@/lib/money/math';
import type { Language } from '@/lib/languages';
import { need } from '@/lib/speech/http';

// The friend's voice: a cloud voice, one buffered clip per sentence, nothing
// streamed through the function. Cartesia takes the language as a parameter,
// so a French word that is also English ("table") is said in French; OpenAI's
// voices guessed and got those wrong (Echo, 2026-10-13).

export type Spoken = { data: Uint8Array; mime: string };

const CARTESIA_VERSION = '2026-08-14';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Says `text`; if Cartesia stays busy, the line falls back to the language's basic voice. */
export async function speak(
  bill: Bill,
  text: string,
  lang: Language,
  pick: VoicePick,
): Promise<Spoken> {
  if (pick.provider !== 'cartesia') return viaGateway(bill, text, pick);
  try {
    return await viaCartesia(bill, text, lang, pick);
  } catch (e) {
    if (!(e instanceof Busy)) throw e;
    return viaGateway(bill, text, lang.basicVoice);
  }
}

class Busy extends Error {}

function viaCartesia(bill: Bill, text: string, lang: Language, pick: VoicePick): Promise<Spoken> {
  return metered(bill, 'voice', `cartesia:${pick.model}:${pick.voice}`, async () => {
    let res!: Response;
    // Cartesia limits concurrent requests per plan: wait briefly and retry when busy.
    for (let attempt = 0; attempt < 4; attempt++) {
      res = await fetch('https://api.cartesia.ai/tts/bytes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${need('CARTESIA_API_KEY')}`,
          'Cartesia-Version': CARTESIA_VERSION,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model_id: pick.model,
          transcript: text,
          voice: { mode: 'id', id: pick.voice },
          language: lang.hint,
          output_format: { container: 'mp3', sample_rate: 44100, bit_rate: 128000 },
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status !== 429) break;
      await sleep(300 + attempt * 400);
    }
    if (res.status === 429) throw new Busy('Cartesia busy');
    if (!res.ok) throw new Error(`Cartesia ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return {
      value: { data: new Uint8Array(await res.arrayBuffer()), mime: 'audio/mpeg' },
      units: { characters: text.length },
    };
  });
}

function viaGateway(bill: Bill, text: string, pick: VoicePick): Promise<Spoken> {
  return metered(bill, 'voice', `${pick.model}:${pick.voice}`, async () => {
    const gw = await gateway();
    const r = await generateSpeech({
      model: gw.speechModel(pick.model),
      text,
      ...(pick.voice ? { voice: pick.voice } : {}),
      outputFormat: 'mp3',
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(30_000),
    });
    return {
      value: { data: r.audio.uint8Array, mime: r.audio.mediaType || 'audio/mpeg' },
      costUsd: gatewayCost(r.providerMetadata),
      units: { characters: text.length },
    };
  });
}
