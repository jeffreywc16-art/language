// What a person may choose for themselves (Settings), and the voice shape
// shared by prefs, admin defaults and the language catalog.

export type VoicePick = {
  provider: 'cartesia' | 'elevenlabs' | 'gateway';
  model: string;
  voice: string;
};

export type Prefs = {
  /** A transcriber id from lib/ai/catalog.ts. */
  transcriber?: string;
  /** A friend model id from lib/ai/catalog.ts. */
  partner?: string;
  /** One premium voice per language code. */
  voices?: Record<string, VoicePick>;
  /** Thinking time on cards, in ms; null waits until they start talking. */
  thinkingMs?: number | null;
  /** Jack's "try basic mode" switch: wins over every premium condition. */
  forceBasic?: boolean;
  /** Add $10 to the saved card when credit runs low (off unless they turn it on). */
  autoTopUp?: boolean;
  /** Why auto top-up switched itself off (a declined card), to show in Settings. */
  autoTopUpStopped?: string;
};

export const THINKING_TIMES: { label: string; ms: number | null }[] = [
  { label: 'Short', ms: 4000 },
  { label: 'Medium', ms: 7000 },
  { label: 'Long', ms: 12000 },
  { label: 'Wait for me', ms: null },
];
export const DEFAULT_THINKING_MS = 7000;
