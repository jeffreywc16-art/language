import 'server-only';
import { transcribe as sdkTranscribe } from 'ai';
import { gateway } from '@/lib/ai/gateway';
import { wavSeconds } from '@/lib/ai/prices';
import { gatewayCost, metered } from '@/lib/money/meter';
import type { Bill } from '@/lib/money/math';
import { hintsFor, type Language } from '@/lib/languages';
import { DEADLINE_MS } from '@/lib/speech/http';
import { DIRECT } from '@/lib/speech/stt/direct';

// Speech to text: one transcript per clip, whatever mix of languages was
// spoken. Clips arrive as 16 kHz mono WAV made in the browser, which every
// provider accepts.

export type HearOpts = {
  /**
   * Language codes they might use in one breath (home + targets). Each
   * provider gets them in its own names (Speechmatics says "cmn" for Mandarin).
   */
  languages: string[];
  /**
   * Pins the language when it is known (a card answer): left to guess,
   * transcribers heard short accented French as English, Portuguese or
   * Japanese (Echo, 2026-10-14).
   */
  expect?: Language;
  /** Phrases to listen for (the deck), where the provider takes them. */
  terms?: string[];
  job?: string;
};

export async function hear(
  bill: Bill,
  transcriber: string,
  audio: Uint8Array,
  mime: string,
  opts: HearOpts,
): Promise<string> {
  const { expect, terms, languages, job = 'transcribe' } = opts;
  const units = { audioSeconds: wavSeconds(audio.length) };
  return metered(bill, job, transcriber, async () => {
    if (transcriber.startsWith('gateway:')) {
      const gw = await gateway();
      const r = await sdkTranscribe({
        model: gw.transcriptionModel(transcriber.slice('gateway:'.length)),
        audio,
        ...(expect
          ? {
              providerOptions: {
                openai: {
                  language: expect.hint,
                  ...(terms?.length ? { prompt: terms.join(', ') } : {}),
                },
                azure: { locales: [expect.locale] },
              },
            }
          : {}),
        abortSignal: AbortSignal.timeout(DEADLINE_MS),
      });
      return { value: r.text.trim(), costUsd: gatewayCost(r.providerMetadata), units };
    }
    const run = DIRECT[transcriber];
    if (!run) throw new Error(`Unknown transcriber ${transcriber}`);
    const pin = expect ? (expect.providerHints?.[transcriber] ?? expect.hint) : undefined;
    return {
      value: await run(audio, mime, { hints: hintsFor(languages, transcriber), pin, terms }),
      units,
    };
  });
}

/** Hears with one transcriber, then the backup if the first fails. Returns which one answered. */
export async function hearWithBackup(
  bill: Bill,
  first: string,
  backup: string,
  audio: Uint8Array,
  mime: string,
  opts: HearOpts,
): Promise<{ text: string; by: string }> {
  try {
    return { text: await hear(bill, first, audio, mime, opts), by: first };
  } catch {
    return { text: await hear(bill, backup, audio, mime, opts), by: backup };
  }
}
