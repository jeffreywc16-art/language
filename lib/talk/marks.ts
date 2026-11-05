import type { Mark, Marks } from '@/lib/db/schema';
import type { RawMatch } from '@/lib/talk/partner';

// Words that mean the same thing across one turn (Jack, 2026-11-05: "synonym
// pairs ... these words, they all mean the same thing"). The model names each
// match as the exact words in each line; this finds every place they sit and
// keeps where (pure, tested). The screen draws one blue line under each, every
// time it appears, and a tap shows the group's words side by side. A word
// that can't be found is dropped rather than lining the wrong thing, and a
// group left without two different words has nothing to pair, so it goes too.

export type Lines = { said: string; recast: string; reply: string };

/** Letters of scripts written with spaces: "sad" never matches inside "sadness". */
const SPACED = /[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\d]/u;
const joined = (a?: string, b?: string) => !!a && !!b && SPACED.test(a) && SPACED.test(b);

/** Every place `words` sits in `line` as whole words, clear of earlier marks. */
function places(line: string, words: string, taken: Mark[]): { at: number; len: number }[] {
  const needle = words.trim().toLowerCase();
  if (!needle) return [];
  const hay = line.toLowerCase();
  const out: { at: number; len: number }[] = [];
  for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + 1)) {
    const end = at + needle.length;
    if (joined(hay[at - 1], hay[at]) || joined(hay[end - 1], hay[end])) continue;
    if ([...taken, ...out].some((m) => at < m.at + m.len && m.at < end)) continue;
    out.push({ at, len: needle.length });
  }
  return out;
}

const KEYS = ['said', 'recast', 'reply'] as const;

export function marksFor(matches: Partial<RawMatch>[] | undefined, lines: Lines): Marks {
  const out: Required<Marks> = { said: [], recast: [], reply: [] };
  let g = 0;
  for (const m of matches ?? []) {
    const found = {
      said: places(lines.said, m?.theirs ?? '', out.said),
      recast: places(lines.recast, m?.recast ?? '', out.recast),
      reply: places(lines.reply, m?.reply ?? '', out.reply),
    };
    const words = new Set(
      KEYS.flatMap((k) => found[k].map((p) => lines[k].slice(p.at, p.at + p.len).toLowerCase())),
    );
    if (words.size < 2) continue;
    for (const k of KEYS) out[k].push(...found[k].map((p) => ({ ...p, g })));
    g++;
  }
  for (const k of KEYS) out[k].sort((a, b) => a.at - b.at);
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

/** A piece of text, where it starts in its line, and its pair group or none. */
export type Painted = { t: string; at: number; g: number | null };

/** Cut `text` (which starts at `offset` in its line) where marks begin and end. */
export function paint(text: string, offset: number, marks: Mark[]): Painted[] {
  const out: Painted[] = [];
  let i = 0;
  const piece = (from: number, to: number, g: number | null) =>
    out.push({ t: text.slice(from, to), at: offset + from, g });
  for (const m of marks) {
    const start = Math.max(m.at - offset, 0);
    const end = Math.min(m.at + m.len - offset, text.length);
    if (end <= start || end <= i) continue;
    if (start > i) piece(i, start, null);
    piece(Math.max(start, i), end, m.g);
    i = end;
  }
  if (i < text.length) piece(i, text.length, null);
  return out;
}

/** One group's words across the turn, each once, in the order said: "sad · 难过". */
export function groupWords(lines: Lines, marks: Marks, g: number): string[] {
  const out: string[] = [];
  for (const k of KEYS)
    for (const m of marks[k] ?? []) {
      const w = lines[k].slice(m.at, m.at + m.len);
      if (m.g === g && !out.some((o) => o.toLowerCase() === w.toLowerCase())) out.push(w);
    }
  return out;
}
