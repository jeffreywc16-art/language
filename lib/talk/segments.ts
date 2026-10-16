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
