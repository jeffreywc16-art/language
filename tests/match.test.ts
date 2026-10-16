import { describe, expect, it } from 'vitest';
import { GOT_IT, heardIt, matchScore } from '@/lib/cards/match';
import { languageOf } from '@/lib/languages';

const fr = languageOf('fr');

describe('matchScore', () => {
  it('counts the phrase said with filler, without accents or punctuation', () => {
    expect(matchScore('Je comprends pas.', 'euh, je comprends pas')).toBeGreaterThanOrEqual(GOT_IT);
    expect(matchScore('Ça veut dire quoi ?', 'ca veut dire quoi')).toBe(1);
  });
});

describe('heardIt (French, by sound)', () => {
  // Real transcripts of accented French from Echo's 2026-10-14 probe.
  it.each([
    ['beaucoup', 'Boku'],
    ['Il y a', 'Ilya'],
    ['Il y a', 'ILL-YA.'],
    ['petit', 'Petite.'],
    ['quelque chose', 'kwelkachos'],
    ['quelque chose', "Quelqu'un chose."],
    ['Ça veut dire quoi ?', 'Sa vedir kwa?'],
    ['Je comprends pas.', 'Je comprans pas.'],
    ['Je comprends pas.', 'um, je comprends pas, I think'],
    ['Je ne comprends pas.', 'je comprends pas'],
  ])('%s ← "%s"', (target, said) => expect(heardIt(target, said, fr)).toBe(true));

  it.each([
    ['Je comprends pas.', "I don't understand"],
    ['Plus lentement, s’il vous plaît.', 'slower please'],
    ['quelque chose', 'qualquer coisa'],
    ['beaucoup', 'ぼく'],
    ['Ça veut dire quoi ?', ''],
    ["C'est pas bon.", "C'est bon"],
    ['quelque chose', "Quelqu'un"],
  ])('%s ← "%s" does not count', (target, said) => expect(heardIt(target, said, fr)).toBe(false));
});

describe('heardIt across scripts', () => {
  it('Spanish and German by words, ignoring accents and umlauts', () => {
    expect(heardIt('¿Cómo estás?', 'como estas', languageOf('es'))).toBe(true);
    expect(heardIt('Wie heißt du?', 'wie heisst du', languageOf('de'))).toBe(true);
    expect(heardIt('Schön!', 'schon', languageOf('de'))).toBe(true);
  });

  it('Chinese by characters, punctuation ignored', () => {
    const zh = languageOf('zh-Hans');
    expect(heardIt('我听不懂。', '嗯，我听不懂', zh)).toBe(true);
    expect(heardIt('我听不懂。', '我听得懂', zh)).toBe(false);
  });

  it('Korean ignores how words are spaced', () => {
    const ko = languageOf('ko');
    expect(heardIt('잘 모르겠어요', '잘모르겠어요', ko)).toBe(true);
    expect(heardIt('천천히 말해 주세요', '천천히 말해주세요', ko)).toBe(true);
    expect(heardIt('잘 모르겠어요', '알겠어요', ko)).toBe(false);
  });

  it('Japanese matches kanji, kana or katakana', () => {
    const ja = languageOf('ja');
    expect(heardIt('分かりません', '分かりません', ja, 'わかりません')).toBe(true);
    expect(heardIt('分かりません', 'わかりません', ja, 'わかりません')).toBe(true);
    expect(heardIt('分かりません', 'ワカリマセン', ja, 'わかりません')).toBe(true);
    expect(heardIt('分かりません', 'わかります', ja, 'わかりません')).toBe(false);
  });
});
