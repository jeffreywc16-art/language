// The choices a person may make on premium (Settings), each with its rough
// price per minute of talk for display. Real charges come from lib/money, not
// from these numbers.

export type Option = { id: string; label: string; perMinute: number };

/** 'gateway:<model>' goes through the AI Gateway; a bare name is a direct provider (lib/speech/stt). */
export const TRANSCRIBERS: Option[] = [
  { id: 'gateway:microsoft/mai-transcribe-2', label: 'Microsoft MAI', perMinute: 0.0017 },
  { id: 'gateway:spacexai/grok-stt', label: 'Grok', perMinute: 0.0017 },
  { id: 'gateway:google/gemini-3.5-transcribe', label: 'Gemini', perMinute: 0.004 },
  { id: 'gateway:openai/gpt-4o-transcribe', label: 'GPT-4o', perMinute: 0.006 },
  { id: 'assemblyai', label: 'AssemblyAI', perMinute: 0.0045 },
  { id: 'soniox', label: 'Soniox', perMinute: 0.0017 },
  { id: 'speechmatics', label: 'Speechmatics', perMinute: 0.004 },
  { id: 'elevenlabs', label: 'ElevenLabs Scribe', perMinute: 0.0067 },
];

/** Friend models. A minute of talk is about three turns. */
export const PARTNERS: Option[] = [
  { id: 'anthropic/claude-haiku-4.5', label: 'Claude Haiku', perMinute: 0.01 },
  { id: 'anthropic/claude-sonnet-5', label: 'Claude Sonnet', perMinute: 0.03 },
  { id: 'google/gemini-3.8-flash', label: 'Gemini Flash', perMinute: 0.004 },
];

/** Premium voices cost about this per minute of the friend speaking. */
export const VOICE_PER_MINUTE = { cartesia: 0.035, elevenlabs: 0.15, gateway: 0.015 } as const;

/**
 * Transcribers that failed a language's check (tests/live) and so aren't
 * offered to anyone who speaks it. Speechmatics writes Mandarin in traditional
 * characters (2026-10-15).
 */
const NOT_FOR: Record<string, string[]> = { speechmatics: ['zh-Hans'] };

/** The transcribers that passed every one of these languages. */
export const transcribersFor = (codes: string[]) =>
  TRANSCRIBERS.filter((t) => !codes.some((c) => NOT_FOR[t.id]?.includes(c)));

export const isTranscriber = (id: unknown) => TRANSCRIBERS.some((t) => t.id === id);
export const isPartner = (id: unknown) => PARTNERS.some((p) => p.id === id);
