import type { Mark, Marks } from '@/lib/db/schema';
import type { RawMatch } from '@/lib/talk/partner';

// Words that mean the same thing across one turn, coloured alike (Jack,
// 2026-11-05: "synonym pairs ... these words, they all mean the same thing").
// The model names each match as the exact words in each line; this finds them
// and keeps where they are (pure, tested). A word that can't be found is
// dropped rather than colouring the wrong thing, and a match left with fewer
// than two places has nothing to pair, so it goes too. Groups are numbered in
// the order they're kept, so the colours run in order down the turn.

export type Lines = { said: string; recast: string; reply: string };

/** The first place `words` sits in `line` that no earlier mark already holds. */
function place(line: string, words: string, taken: Mark[]): { at: number; len: number } | null {
  const needle = words.trim();
  if (!needle) return null;
  const hay = line.toLowerCase();
  let from = 0;
  for (;;) {
    const at = hay.indexOf(needle.toLowerCase(), from);
    if (at < 0) return null;
    const end = at + needle.length;
    if (!taken.some((m) => at < m.at + m.len && m.at < end)) return { at, len: needle.length };
    from = at + 1;
  }
}

export function marksFor(matches: Partial<RawMatch>[] | undefined, lines: Lines): Marks {
  const out: Required<Marks> = { said: [], recast: [], reply: [] };
  let g = 0;
  for (const m of matches ?? []) {
    const found = {
      said: place(lines.said, m?.theirs ?? '', out.said),
      recast: place(lines.recast, m?.recast ?? '', out.recast),
      reply: place(lines.reply, m?.reply ?? '', out.reply),
    };
    const where = (Object.keys(found) as (keyof Lines)[]).filter((k) => found[k]);
    if (where.length < 2) continue;
    for (const k of where) out[k].push({ ...found[k]!, g });
    g++;
  }
  for (const k of Object.keys(out) as (keyof Lines)[]) out[k].sort((a, b) => a.at - b.at);
  return out;
}

/**
 * Stored marks as a line can show them, or none: a row written before marks
 * existed, or broken some other way, shows plain instead of taking the
 * conversation down with it (code-quality 16).
 */
export function shownMarks(stored: unknown, key: keyof Marks): Mark[] {
  const list = (stored as Marks | null)?.[key];
  if (!Array.isArray(list)) return [];
  return list.filter(
    (m): m is Mark =>
      !!m && Number.isInteger(m.at) && Number.isInteger(m.len) && Number.isInteger(m.g),
  );
}

/** A piece of text, coloured by its pair group or not. */
export type Painted = { t: string; g: number | null };

/** Cut `text` (which starts at `offset` in its line) where marks begin and end. */
export function paint(text: string, offset: number, marks: Mark[]): Painted[] {
  const out: Painted[] = [];
  let i = 0;
  for (const m of marks) {
    const start = Math.max(m.at - offset, 0);
    const end = Math.min(m.at + m.len - offset, text.length);
    if (end <= start || end <= i) continue;
    if (start > i) out.push({ t: text.slice(i, start), g: null });
    out.push({ t: text.slice(Math.max(start, i), end), g: m.g });
    i = end;
  }
  if (i < text.length) out.push({ t: text.slice(i), g: null });
  return out;
}

/** The pairs to show under a recast: what they said, beside what it became. */
export function pairsOf(lines: Pick<Lines, 'said' | 'recast'>, said: Mark[], recast: Mark[]) {
  return recast.flatMap((r) => {
    const s = said.find((m) => m.g === r.g);
    return s
      ? [
          {
            g: r.g,
            theirs: lines.said.slice(s.at, s.at + s.len),
            recast: lines.recast.slice(r.at, r.at + r.len),
          },
        ]
      : [];
  });
}
