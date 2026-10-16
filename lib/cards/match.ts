import type { Language } from '@/lib/languages';

// Did their answer contain the phrase? (pure, tested). Ported from Echo and
// extended to every script in the catalog. Either way of matching is enough:
// - by text, in order, ignoring accents, case and punctuation (a dropped "ne"
//   or an extra "euh" still counts). Latin scripts compare words; Chinese,
//   Japanese and Korean compare characters (Korean spacing is inconsistent in
//   both transcripts and phrases, so spaces are ignored there). Japanese also
//   matches against the card's kana reading, since transcribers may write kana
//   where the card has kanji, and katakana counts as hiragana;
// - by sound, for languages with sound rules (French): transcribers spell
//   accented French by ear ("Boku", "Ilya"), so both sides are reduced to a
//   rough sound key and the phrase is looked for anywhere in the answer.
// Decides only when the card comes back; nothing is shown as a score.

export const GOT_IT = 0.85;
export const SOUNDS_RIGHT = 0.75;
/** Words a speaker drops without changing the meaning ("je (ne) comprends pas"). */
const OPTIONAL: Record<string, string[]> = { fr: ['ne', 'n'] };

type Judge = Pick<Language, 'script' | 'soundRules'>;

export function words(s: string): string[] {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[’'`-]/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Katakana to hiragana, so either spelling of a Japanese word matches. */
const toHiragana = (s: string) =>
  s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

function units(s: string, script: Judge['script']): string[] {
  if (script === 'latin') return words(s);
  const joined = words(script === 'japanese' ? toHiragana(s) : s).join('');
  return [...joined];
}

/** How much of the target they said, in order: 0 to 1. */
export function matchScore(
  target: string,
  attempt: string,
  script: Judge['script'] = 'latin',
  optional: string[] = [],
): number {
  const t = units(target, script).filter((w) => !optional.includes(w));
  const a = units(attempt, script);
  if (!t.length) return 0;
  // Longest common subsequence, one row at a time.
  const row = new Array(a.length + 1).fill(0);
  for (let i = 1; i <= t.length; i++) {
    let prev = 0;
    for (let j = 1; j <= a.length; j++) {
      const keep = row[j];
      row[j] = t[i - 1] === a[j - 1] ? prev + 1 : Math.max(row[j], row[j - 1]);
      prev = keep;
    }
  }
  return row[a.length] / t.length;
}

/** A rough French sound key: what is heard, not how it is spelled. */
export function frenchSound(s: string): string {
  const ws = s
    .toLowerCase()
    .normalize('NFD')
    .replace(/ç/g, 's')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    // Silent endings: a final e (es, ent), then a final consonant.
    .map((w) => (w.length > 2 ? w.replace(/(ent|es|e)$/, '').replace(/[stxdzp]$/, '') || w : w));
  return (
    ws
      .join('')
      .replace(/eau|au/g, 'o')
      .replace(/oi|oy/g, 'wa')
      .replace(/qu|ck|q/g, 'k')
      // English ears write "qu" as "kw" (quoi = kwa); same on both sides.
      .replace(/kw/g, 'k')
      .replace(/c(?=[eiy])/g, 's')
      .replace(/c(?!h)/g, 'k')
      .replace(/ch|sh/g, 'S')
      .replace(/ph/g, 'f')
      .replace(/g(?=[eiy])|zh/g, 'j')
      .replace(/th/g, 't')
      .replace(/h/g, '')
      .replace(/ou|oo/g, 'u')
      .replace(/eu|oe/g, 'e')
      .replace(/ai|ei|ay|ey|er$/g, 'e')
      .replace(/[ae][nm](?![aeiou])/g, 'A')
      .replace(/o[nm](?![aeiou])/g, 'O')
      .replace(/(?:[aei]?[iy]|u)[nm](?![aeiou])/g, 'I')
      .replace(/y/g, 'i')
      .replace(/(.)\1+/g, '$1')
  );
}

/** How well the target's sound appears anywhere in the attempt: 0 to 1. */
export function soundScore(target: string, attempt: string): number {
  const t = frenchSound(target);
  const a = frenchSound(attempt);
  if (!t) return 0;
  // Edit distance of the whole target against the best stretch of the attempt.
  let prev = new Array(a.length + 1).fill(0);
  for (let i = 1; i <= t.length; i++) {
    const cur = [i];
    for (let j = 1; j <= a.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (t[i - 1] === a[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - Math.min(...prev) / t.length;
}

/** Whether their answer counts, by the language's own rules. */
export function heardIt(target: string, attempt: string, lang: Judge, reading = ''): boolean {
  const optional = lang.soundRules ? OPTIONAL[lang.soundRules] : [];
  if (matchScore(target, attempt, lang.script, optional) >= GOT_IT) return true;
  if (reading && matchScore(reading, attempt, lang.script) >= GOT_IT) return true;
  return lang.soundRules === 'fr' && soundScore(target, attempt) >= SOUNDS_RIGHT;
}
