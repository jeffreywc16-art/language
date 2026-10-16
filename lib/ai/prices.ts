// What a call costs us when the provider doesn't say (pure). Gateway calls
// report their real cost (providerMetadata.gateway.cost, probed 2026-10-15),
// so this table is for direct providers and for gateway calls whose cost
// never came back. List prices checked 2026-10-15; plan-billed providers
// (Cartesia, ElevenLabs) at their overage rate, which is what one more unit
// really costs once the plan is in use.

export type Units = {
  inputTokens?: number;
  outputTokens?: number;
  audioSeconds?: number;
  characters?: number;
};

type Price =
  | { per: 'token'; input: number; output: number }
  | { per: 'second'; usd: number }
  | { per: 'character'; usd: number };

const PRICES: Record<string, Price> = {
  // Language models, USD per token.
  'anthropic/claude-haiku-4.5': { per: 'token', input: 1e-6, output: 5e-6 },
  'anthropic/claude-sonnet-5': { per: 'token', input: 3e-6, output: 15e-6 },
  'anthropic/claude-opus-5.5': { per: 'token', input: 5e-6, output: 25e-6 },
  'google/gemini-3.8-flash': { per: 'token', input: 0.3e-6, output: 2.5e-6 },
  'openai/gpt-oss-120b': { per: 'token', input: 0.1e-6, output: 0.5e-6 },
  // Transcribers, USD per second of audio.
  'gateway:microsoft/mai-transcribe-2': { per: 'second', usd: 0.00002778 },
  'gateway:spacexai/grok-stt': { per: 'second', usd: 0.000028 },
  'gateway:google/gemini-3.5-transcribe': { per: 'second', usd: 0.000067 },
  'gateway:openai/gpt-4o-transcribe': { per: 'second', usd: 0.0001 },
  assemblyai: { per: 'second', usd: 0.000075 },
  soniox: { per: 'second', usd: 0.000028 },
  speechmatics: { per: 'second', usd: 0.000067 },
  elevenlabs: { per: 'second', usd: 0.00011 },
  // Voices, USD per character.
  cartesia: { per: 'character', usd: 0.00004 },
  'elevenlabs-tts': { per: 'character', usd: 0.00018 },
  'fish-audio/drama-3': { per: 'character', usd: 0.00001 },
  'openai/tts-1': { per: 'character', usd: 0.000015 },
};

/** Fallback for anything unlisted: priced like the dearest common model, so we never undercharge. */
const UNKNOWN: Price = { per: 'token', input: 5e-6, output: 25e-6 };

/** The table key for a model id ("cartesia:sonic-3.6:<voice>" prices as "cartesia"). */
function keyOf(model: string): string {
  if (PRICES[model]) return model;
  const head = model.split(':')[0];
  if (head === 'gateway') return model.split(':').slice(0, 2).join(':');
  return head;
}

/** Estimated cost in USD for the units a call used. */
export function estimateUsd(model: string, units: Units): number {
  const p = PRICES[keyOf(model)] ?? UNKNOWN;
  if (p.per === 'token')
    return (units.inputTokens ?? 0) * p.input + (units.outputTokens ?? 0) * p.output;
  if (p.per === 'second') return (units.audioSeconds ?? 0) * p.usd;
  return (units.characters ?? 0) * p.usd;
}

/** Seconds of audio in a 16 kHz mono 16-bit WAV (the app's own clips). */
export function wavSeconds(bytes: number): number {
  return Math.max(0, bytes - 44) / 32000;
}
