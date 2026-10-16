import type { Language } from '@/lib/languages';

// A rough "is this text in that language?" for the live language check: the
// script for zh/ja/ko, and common short words for the Latin-script languages
// (enough to tell Spanish from Portuguese from Italian in a sentence or two).

const STOP: Record<string, string[]> = {
  en: ['the', 'and', 'you', 'is', 'to', 'it', 'that', 'what', 'how', 'was'],
  es: ['el', 'la', 'que', 'de', 'y', 'es', 'tu', 'qué', 'cómo', 'muy', 'pero', 'estás'],
  fr: ['le', 'la', 'et', 'est', 'tu', 'que', 'de', 'je', 'pas', 'ça', 'c’est', "c'est", 'vous'],
  de: ['der', 'die', 'das', 'und', 'ist', 'du', 'nicht', 'ich', 'wie', 'war', 'es'],
  it: ['il', 'la', 'che', 'di', 'e', 'è', 'non', 'come', 'sei', 'ti', 'per'],
  'pt-BR': ['o', 'a', 'que', 'de', 'e', 'é', 'você', 'não', 'como', 'foi', 'pra', 'muito'],
};

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

export function looksLike(text: string, lang: Language): boolean {
  const t = text.trim();
  if (!t) return false;
  const han = count(t, /\p{Script=Han}/gu);
  const kana = count(t, /[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
  const hangul = count(t, /\p{Script=Hangul}/gu);
  const latin = count(t, /\p{Script=Latin}/gu);
  if (lang.script === 'han') return han > latin && kana === 0;
  if (lang.script === 'japanese') return kana > 0 && kana + han > latin;
  if (lang.script === 'hangul') return hangul > latin;
  if (han + kana + hangul > latin) return false;
  const words = t.toLowerCase().split(/[^\p{L}’']+/u);
  const score = (code: string) => words.filter((w) => STOP[code]?.includes(w)).length;
  const mine = score(lang.code);
  return mine > 0 && Object.keys(STOP).every((c) => c === lang.code || score(c) <= mine);
}

/**
 * The same question asked of a cheap model, for Latin-script text where common
 * words can't decide it (a short card like "¿Puedes repetir?" has none). Test
 * use only.
 */
export async function judgedAs(
  text: string,
  ask: (prompt: string) => Promise<string>,
): Promise<string> {
  const answer = await ask(
    `Which language is this written in? Reply with only its ISO 639-1 code (for Portuguese, pt).\n\n${text}`,
  );
  return answer.trim().toLowerCase().slice(0, 2);
}
