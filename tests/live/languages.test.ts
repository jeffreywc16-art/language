import { describe, expect, it } from 'vitest';
import { generateText, Output } from 'ai';
import { z } from 'zod';
import { LANGUAGES, languageOf, type Language } from '@/lib/languages';
import { PARTNERS, transcribersFor } from '@/lib/ai/catalog';
import { gateway, quick } from '@/lib/ai/gateway';
import type { Bill } from '@/lib/money/math';
import { speak } from '@/lib/speech/tts';
import { hear } from '@/lib/speech/stt';
import { partnerPrompt, turnSchema } from '@/lib/talk/partner';
import { cardsPrompt } from '@/lib/cards/writer';
import { memoryPrompt } from '@/lib/memory/writer';
import { heardIt, matchScore } from '@/lib/cards/match';
import { judgedAs, looksLike } from './looks';

// The language gate (docs/design.md, Languages): every committed job on both
// tiers, for every language in the catalog, against the real providers. A
// language or an option that fails stays out of the catalog. Run with
// `npm run check:languages` before launch and whenever a model changes.

const bill: Bill = {
  userId: null,
  requestId: 'check-languages',
  tier: 'admin',
  exempt: true,
  markup: 1,
};
const home = languageOf('en');
const MAI = 'gateway:microsoft/mai-transcribe-2';
const GROK = 'gateway:spacexai/grok-stt';
const SHORT: Record<string, string> = {
  en: "I don't understand.",
  es: 'No entiendo.',
  fr: 'Je comprends pas.',
  'zh-Hans': '我听不懂。',
  de: 'Ich verstehe nicht.',
  it: 'Non capisco.',
  ja: 'わかりません。',
  ko: '잘 모르겠어요.',
  'pt-BR': 'Não entendi.',
};
const clips = new Map<string, Uint8Array>();
const wavOf = async (lang: Language, text: string) => {
  const key = `${lang.code}|${text}`;
  if (!clips.has(key)) clips.set(key, (await speak(bill, text, lang, lang.voices[0])).data);
  return clips.get(key)!;
};
const similar = (a: string, b: string, lang: Language) => matchScore(a, b, lang.script);
const ask = async (prompt: string) =>
  (
    await generateText({
      model: (await gateway())('openai/gpt-oss-120b'),
      prompt,
      providerOptions: { openai: { reasoningEffort: 'low' } },
    })
  ).text;
/** In the language: by script for zh/ja/ko, by a judge for Latin scripts. */
const inLanguage = async (text: string, lang: Language) =>
  lang.script === 'latin' ? (await judgedAs(text, ask)) === lang.hint : looksLike(text, lang);
/** Fails with what came back, so a failure says why. */

describe.each(LANGUAGES.map((l) => [l.code, l] as const))('%s', (_code, lang) => {
  it.each(lang.voices.map((v, i) => [i + 1, v] as const))(
    'premium voice %i is heard back',
    async (_i, v) => {
      const audio = await speak(bill, lang.sample, lang, v);
      const text = await hear(bill, MAI, audio.data, audio.mime, { languages: [lang.code] });
      expect(similar(lang.sample, text, lang)).toBeGreaterThanOrEqual(0.9);
    },
  );

  it.each([MAI, GROK])('basic voice is heard back by %s', async (t) => {
    const audio = await speak(bill, lang.sample, lang, lang.basicVoice);
    const text = await hear(bill, t, audio.data, audio.mime, { languages: [lang.code] });
    expect(similar(lang.sample, text, lang), text).toBeGreaterThanOrEqual(0.9);
  });

  it.each(transcribersFor([lang.code]).map((t) => [t.label, t.id] as const))(
    'transcriber %s',
    async (_l, id) => {
      const audio = await wavOf(lang, lang.sample);
      const text = await hear(bill, id, audio, 'audio/mpeg', { languages: [home.code, lang.code] });
      expect(similar(lang.sample, text, lang), text).toBeGreaterThanOrEqual(0.9);
    },
  );

  it.each([...PARTNERS.map((p) => p.id), 'openai/gpt-oss-120b'])(
    'friend %s answers in the language',
    async (model) => {
      const gw = await gateway();
      const r = await generateText({
        model: gw(model),
        system: partnerPrompt(lang, { callName: 'Sam', home, level: 'a beginner', memory: '' }),
        prompt: 'Today was so tiring, my boss kept talking about the project.',
        output: Output.object({ schema: turnSchema }),
        providerOptions: quick(model),
      });
      expect(await inLanguage(r.output.reply, lang), r.output.reply).toBe(true);
      if (lang.reading !== 'none') expect(r.output.replyWords.some((w) => w.reading)).toBe(true);
    },
  );

  it.each([
    ['elevenlabs', true],
    ['gateway:openai/gpt-4o-transcribe', true],
    [MAI, false],
  ] as const)('checker %s hears a short answer', async (checker, withTerms) => {
    const phrase = SHORT[lang.code];
    for (const voice of [lang.voices[0], lang.basicVoice]) {
      const audio = await speak(bill, phrase, lang, voice);
      const text = await hear(bill, checker, audio.data, audio.mime, {
        languages: [lang.code],
        expect: lang,
        terms: withTerms ? [phrase] : undefined,
        job: 'check',
      });
      expect(heardIt(phrase, text, lang), `${voice.provider} → ${text}`).toBe(true);
    }
  });

  it.each(['anthropic/claude-opus-5.5', 'anthropic/claude-sonnet-5', 'openai/gpt-oss-120b'])(
    'card writer %s',
    async (model) => {
      const gw = await gateway();
      const r = await generateText({
        model: gw(model),
        prompt: cardsPrompt(
          lang,
          home,
          'Sam',
          [],
          { memory: '', reached: [] },
          { kind: 'batch', n: 3 },
        ),
        output: Output.object({
          schema: z.object({
            cards: z.array(
              z.object({
                phrase: z.string(),
                sounds: z.string(),
                reading: z.string(),
                cue: z.string(),
              }),
            ),
          }),
        }),
        providerOptions: quick(model),
      });
      expect(r.output.cards.length).toBeGreaterThan(0);
      const phrases = r.output.cards.map((c) => c.phrase).join(' / ');
      expect(await inLanguage(phrases, lang), phrases).toBe(true);
      if (lang.script === 'japanese')
        for (const c of r.output.cards) expect(c.reading, c.phrase).toMatch(/\p{Script=Hiragana}/u);
    },
  );

  it.each(['anthropic/claude-sonnet-5', 'openai/gpt-oss-120b'])(
    'memory writer %s',
    async (model) => {
      const gw = await gateway();
      const r = await generateText({
        model: gw(model),
        prompt: memoryPrompt('Sam', '', [
          { language: lang.code, lines: [`Them: ${lang.sample}`, `Friend: ${SHORT[lang.code]}`] },
        ]),
        providerOptions: quick(model),
      });
      expect(r.text.trim().length).toBeGreaterThan(20);
    },
  );
});
