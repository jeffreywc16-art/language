import { words } from '@/lib/cards/match';

// Whether the model's recast is one (pure, tested). Shown as "how a native
// speaker would say it", a wrong one is confidently wrong, so two kinds are
// dropped: one that only changes punctuation or apostrophes (gpt-oss does
// this; their own line twice would read as a correction), and one that is
// really the friend's reply again (Haiku did this on a sentence with an
// English name, 2026-11-05). A recast of English speech shares nothing with
// what they said, so the reply test asks for a close copy, not just a closer one.

/** How close a recast must be to the reply to be taken for it. */
const REPLY_COPY = 0.6;

/** Neighbouring letter pairs, which compare lines in any script. */
function bigrams(s: string): Set<string> {
  const t = words(s).join('');
  const out = new Set<string>();
  for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2));
  return out;
}

/** Shared letter pairs, 0 (nothing alike) to 1 (the same). */
export function likeness(a: string, b: string): number {
  const x = bigrams(a);
  const y = bigrams(b);
  if (!x.size || !y.size) return 0;
  let both = 0;
  for (const p of x) if (y.has(p)) both++;
  return (2 * both) / (x.size + y.size);
}

/** The recast to show, or '' when it isn't one. */
export function realRecast(recast: string, said: string, reply: string): string {
  if (words(recast).join(' ') === words(said).join(' ')) return '';
  const toReply = likeness(recast, reply);
  if (toReply >= REPLY_COPY && toReply > likeness(recast, said)) return '';
  return recast;
}
