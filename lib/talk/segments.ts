import type { Segment } from '@/lib/db/schema';
import type { RawWord } from '@/lib/talk/partner';

// A line on screen is a list of segments whose texts, joined, are exactly the
// line (pure, tested). The model names only the content words, each exactly as
// it appears, in order; this finds them and leaves everything between them as
// plain text. A word that can't be found is dropped (untappable) rather than
// tapping the wrong thing. Asking the model to retype the whole line as
// segments drifted and cost seconds (Echo probe, 2026-10-13).

export function toSegments(
  line: string,
  words: Partial<RawWord>[] | undefined,
): { segments: Segment[]; missed: number } {
  const segments: Segment[] = [];
  let cursor = 0;
  let missed = 0;
  for (const w of words ?? []) {
    if (!w?.surface || !w.lemma) continue;
    const at = line.indexOf(w.surface, cursor);
    if (at < 0) {
      missed++;
      continue;
    }
    if (at > cursor) segments.push({ t: line.slice(cursor, at), w: null });
    segments.push({ t: w.surface, w: { lemma: w.lemma, reading: w.reading ?? '' } });
    cursor = at + w.surface.length;
  }
  if (cursor < line.length) segments.push({ t: line.slice(cursor), w: null });
  return { segments, missed };
}

/**
 * Stored segments as a line can show them: every segment a piece of text, and
 * a tappable word only where it names one. Anything else (a row written by an
 * older version, or broken some other way) comes back null, so the line shows
 * as plain text instead of taking the whole conversation down with it
 * (code-quality 16).
 */
export function shownSegments(stored: unknown): Segment[] | null {
  if (!Array.isArray(stored) || !stored.length) return null;
  const seg = (s: unknown): s is Segment => {
    if (!s || typeof s !== 'object') return false;
    const { t, w } = s as { t?: unknown; w?: unknown };
    if (typeof t !== 'string') return false;
    return (
      w == null || (typeof w === 'object' && typeof (w as { lemma?: unknown }).lemma === 'string')
    );
  };
  return stored.every(seg) ? stored : null;
}
