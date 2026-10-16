import type { Config } from '@/lib/config';
import type { Language } from '@/lib/languages';
import { isPartner, isTranscriber } from '@/lib/ai/catalog';
import type { Prefs, VoicePick } from '@/lib/ai/prefs';

// Which model does which job, by tier (pure). Premium while someone has credit;
// basic (cheap open-weight models on the gateway, paid by Jack) when they don't.
// Basic choices were checked on all nine languages, 2026-10-15: MAI and Grok
// heard every voice back at 0.95-1.00; gpt-oss-120b answered in the right
// language with structured output in about a second. Gemma 4 had no structured
// output on the gateway and took up to 51 s.

export type Tier = 'premium' | 'basic';

export type Stack = {
  tier: Tier;
  transcriber: string;
  /** Tried when the transcriber fails. */
  transcriberBackup: string;
  partner: string;
  voice: (lang: Language) => VoicePick;
  checker: string;
  checkerBackup: string;
  writer: string;
  writerFallback: string;
  memoryWriter: string;
};

const MAI = 'gateway:microsoft/mai-transcribe-2';
const GROK = 'gateway:spacexai/grok-stt';
const GPT_OSS = 'openai/gpt-oss-120b';

export function stackFor(tier: Tier, prefs: Prefs, config: Config): Stack {
  if (tier === 'basic')
    return {
      tier,
      transcriber: MAI,
      transcriberBackup: GROK,
      partner: GPT_OSS,
      voice: (lang) => lang.basicVoice,
      checker: MAI,
      checkerBackup: GROK,
      writer: GPT_OSS,
      writerFallback: GPT_OSS,
      memoryWriter: GPT_OSS,
    };
  const transcriber = isTranscriber(prefs.transcriber)
    ? prefs.transcriber!
    : config.defaultTranscriber;
  return {
    tier,
    transcriber,
    transcriberBackup: transcriber === MAI ? GROK : MAI,
    partner: isPartner(prefs.partner) ? prefs.partner! : config.defaultPartner,
    voice: (lang) => {
      const pick = prefs.voices?.[lang.code];
      // Only voices the catalog offers for that language (they passed its check).
      return lang.voices.find((v) => pick && v.voice === pick.voice) ?? lang.voices[0];
    },
    // ElevenLabs was fastest and as accurate as any on short accented answers
    // (Echo, 2026-10-14 probe), and takes the deck's phrases as key terms.
    checker: 'elevenlabs',
    checkerBackup: 'gateway:openai/gpt-4o-transcribe',
    // Opus on the gateway sometimes answers "no access at this time" (Luminate,
    // 2026-09-25); Sonnet writes good cards too.
    writer: 'anthropic/claude-opus-5.5',
    writerFallback: 'anthropic/claude-sonnet-5',
    memoryWriter: 'anthropic/claude-sonnet-5',
  };
}
