import type { VoicePick } from '@/lib/ai/prefs';

// Every language the app speaks. Nothing else names a language: prompts,
// transcriber hints, sentence cutting, card judging and the screen all read
// these records. A language is here only if every model in both stacks passed
// scripts/check-languages.mjs for it (round trips 2026-10-15: 0.95-1.00).

export type Script = 'latin' | 'han' | 'japanese' | 'hangul';

export type Language = {
  /** BCP-47 tag; the key for this language everywhere. */
  code: string;
  /** Written in the language itself. */
  label: string;
  /** English name, for app screens and prompts. */
  name: string;
  /** ISO 639-1, as transcribers take it. */
  hint: string;
  /** Full locale, for providers that want one (Microsoft). */
  locale: string;
  /** Where a provider names the language differently. */
  providerHints?: Record<string, string>;
  /** How a word's reading is shown on its word card, if the script needs one. */
  reading: 'none' | 'pinyin' | 'kana' | 'romanized';
  script: Script;
  /** Characters a sentence ends on, for cutting speech into pieces. */
  sentenceEnds: string;
  /** A friendly line for auditioning voices. */
  sample: string;
  /** Sound rules for judging a card answer by ear (lib/cards/match.ts). */
  soundRules?: 'fr';
  /** Premium voices on offer, the first being the default. */
  voices: VoicePick[];
  /** The basic-mode voice (Fish drama-3, a public fish.audio reference). */
  basicVoice: VoicePick;
};

const cartesia = (voice: string): VoicePick => ({
  provider: 'cartesia',
  model: 'sonic-3.6',
  voice,
});
const fish = (voice: string): VoicePick => ({
  provider: 'gateway',
  model: 'fish-audio/drama-3',
  voice,
});
const LATIN_ENDS = '.!?…';

export const LANGUAGES: Language[] = [
  {
    code: 'en',
    label: 'English',
    name: 'English',
    hint: 'en',
    locale: 'en-US',
    reading: 'none',
    script: 'latin',
    sentenceEnds: LATIN_ENDS,
    sample: 'Hey, how was your day? Did anything fun happen at work?',
    // Parker: casual, warm. Skylar, Archie (British).
    voices: [
      cartesia('30894953-bcce-41fe-892c-15ce19c843ff'),
      cartesia('db6b0ed5-d5d3-463d-ae85-518a07d3c2b4'),
      cartesia('ef191366-f52f-447a-a398-ed8c0f2943a1'),
    ],
    basicVoice: fish('933563129e564b19a115bedd57b7406a'), // "Sarah"
  },
  {
    code: 'es',
    label: 'Español',
    name: 'Spanish',
    hint: 'es',
    locale: 'es-MX',
    reading: 'none',
    script: 'latin',
    sentenceEnds: LATIN_ENDS,
    sample: '¿Qué tal tu día? ¿Pasó algo divertido en el trabajo?',
    // Mateo: warm, genuine, conversational. Ximena.
    voices: [
      cartesia('2fc4f1ec-bfd0-46f1-8e6d-d4279eaaf838'),
      cartesia('3597a26f-80ef-4bd5-8101-9699bc764917'),
    ],
    basicVoice: fish('e296306da5d449999f6e35c2b9f60aea'), // "Colombiana IA"
  },
  {
    code: 'fr',
    label: 'Français',
    name: 'French',
    hint: 'fr',
    locale: 'fr-FR',
    reading: 'none',
    script: 'latin',
    sentenceEnds: LATIN_ENDS,
    soundRules: 'fr',
    sample: "Salut ! Alors, ta journée s'est bien passée ? Raconte-moi un peu, je t'écoute.",
    // Henri: natural (Echo's). Josette.
    voices: [
      cartesia('d9f4af15-c402-4f50-bbda-d8823d028d6a'),
      cartesia('3b7d569e-01fc-45ef-b74b-29460956c691'),
    ],
    basicVoice: fish('a288bdc744da4ad194921adad6863175'), // "Clémence"
  },
  {
    code: 'zh-Hans',
    label: '简体中文',
    name: 'Mandarin Chinese, written in simplified characters',
    hint: 'zh',
    locale: 'zh-CN',
    providerHints: { speechmatics: 'cmn' },
    reading: 'pinyin',
    script: 'han',
    sentenceEnds: '。！？…!?',
    sample: '嘿，今天过得怎么样？是不是有点累？跟我说说吧，我在听。',
    // Hua: upbeat, conversational (Echo's). Jing.
    voices: [
      cartesia('7a5d4663-88ae-47b7-808e-8f9b9ee4127b'),
      cartesia('6eb8965c-e295-47bd-a9e4-3eeebb3abcff'),
    ],
    basicVoice: fish('5c353fdb312f4888836a9a5680099ef0'), // "女大学生"
  },
  {
    code: 'de',
    label: 'Deutsch',
    name: 'German',
    hint: 'de',
    locale: 'de-DE',
    reading: 'none',
    script: 'latin',
    sentenceEnds: LATIN_ENDS,
    sample: 'Hey, wie war dein Tag? Ist bei der Arbeit etwas Lustiges passiert?',
    // Sebastian: warm. Marlene.
    voices: [
      cartesia('b7187e84-fe22-4344-ba4a-bc013fcb533e'),
      cartesia('9b4d08b6-0494-4301-ab92-9150f4ee2718'),
    ],
    basicVoice: fish('88b18e0d81474a0ca08e2ea6f9df5ff4'), // "Christa deutsch"
  },
  {
    code: 'it',
    label: 'Italiano',
    name: 'Italian',
    hint: 'it',
    locale: 'it-IT',
    reading: 'none',
    script: 'latin',
    sentenceEnds: LATIN_ENDS,
    sample: 'Ciao, com’è andata la giornata? È successo qualcosa di divertente al lavoro?',
    // Lorenzo: approachable, everyday. Elena.
    voices: [
      cartesia('ee16f140-f6dc-490e-a1ed-c1d537ea0086'),
      cartesia('00e9ec78-2002-41dd-8d19-6b1d3b17a461'),
    ],
    basicVoice: fish('130bd00e5d89470bb0352d20b8c4bf8b'), // "Narratore Calmo"
  },
  {
    code: 'ja',
    label: '日本語',
    name: 'Japanese',
    hint: 'ja',
    locale: 'ja-JP',
    reading: 'kana',
    script: 'japanese',
    sentenceEnds: '。！？…!?',
    sample: 'ねえ、今日はどうだった？仕事で何か面白いことあった？',
    // Aiko: calm, conversational. Yuto.
    voices: [
      cartesia('498e7f37-7fa3-4e2c-b8e2-8b6e9276f956'),
      cartesia('7ca2afba-a719-4f06-9af2-ea2b8e3cf14c'),
    ],
    basicVoice: fish('0089dce5fefb4c6ba9b9f2f0debe1ddc'), // "落ち着いた女性"
  },
  {
    code: 'ko',
    label: '한국어',
    name: 'Korean',
    hint: 'ko',
    locale: 'ko-KR',
    reading: 'romanized',
    script: 'hangul',
    sentenceEnds: '.!?…',
    sample: '오늘 하루 어땠어? 회사에서 재미있는 일 있었어?',
    // Taehyun: warm, genuine, conversational. Hyerin.
    voices: [
      cartesia('e1717dc3-b87b-4720-aa7f-b6db290e0609'),
      cartesia('90dba946-774b-40ed-98d9-ac3835117827'),
    ],
    basicVoice: fish('4a81bbbb5cd44f22922bf934cb93b369'), // "일반여성2"
  },
  {
    code: 'pt-BR',
    label: 'Português',
    name: 'Brazilian Portuguese',
    hint: 'pt',
    locale: 'pt-BR',
    reading: 'none',
    script: 'latin',
    sentenceEnds: LATIN_ENDS,
    sample: 'E aí, como foi o seu dia? Aconteceu algo engraçado no trabalho?',
    // Larissa: friendly, everyday. Heitor.
    voices: [
      cartesia('8d826d43-20ad-4c56-8d37-1048eccca1bf'),
      cartesia('b0f46533-d4bb-493f-a26f-a99e1f2e86e3'),
    ],
    basicVoice: fish('1d8cb595b6284ff7aa7e8fec7b93249d'), // "Modelo 01"
  },
];

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

export function isLanguage(code: unknown): code is string {
  return typeof code === 'string' && BY_CODE.has(code);
}

/** The record for a code; unknown codes are a programming error upstream. */
export function languageOf(code: string): Language {
  const l = BY_CODE.get(code);
  if (!l) throw new Error(`Unknown language ${code}`);
  return l;
}

/** Hints for one breath that may mix the home language with any of their targets. */
export function hintsFor(codes: string[], provider?: string): string[] {
  const hints = codes
    .filter(isLanguage)
    .map((c) => languageOf(c))
    .map((l) => (provider && l.providerHints?.[provider]) || l.hint);
  return [...new Set(hints)];
}
