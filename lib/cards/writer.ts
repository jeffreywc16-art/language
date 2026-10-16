import 'server-only';
import { and, asc, desc, eq, max } from 'drizzle-orm';
import { generateText, Output } from 'ai';
import { z } from 'zod';
import { db } from '@/lib/db';
import { cards, conversations, turns } from '@/lib/db/schema';
import { gateway, quick } from '@/lib/ai/gateway';
import { gatewayCost, metered } from '@/lib/money/meter';
import type { Bill } from '@/lib/money/math';
import type { Stack } from '@/lib/ai/stacks';
import { languageOf, type Language } from '@/lib/languages';
import type { User } from '@/lib/auth/session';

// Call-and-response cards, written in batches as someone needs them. The goal
// (Echo's, from Jack): the floor a conversation needs, saying anything in plain
// words by talking around it. Memory hooks were tried in Echo and dropped ("the
// analogies are very bad"). Batches also draw on what this person has been
// reaching for in conversation, and "I want to say" asks for one thing directly.

export const BATCH = 20;
/** Write the next batch when fewer unseen cards than this are left. */
export const REFILL_BELOW = 12;

type Ask = { kind: 'batch'; n: number } | { kind: 'asked'; want: string };

export function cardsPrompt(
  lang: Language,
  home: Language,
  name: string,
  have: string[],
  context: { memory: string; reached: string[] },
  ask: Ask,
): string {
  const sounds =
    home.script === 'latin'
      ? `how it sounds, respelled for someone who reads ${home.name}`
      : 'an empty sounds field';
  const reading =
    lang.script === 'japanese' ? ' and its reading in hiragana' : ' and an empty reading';
  const known = have.length
    ? `They already have these, in order: ${have.join(' · ')}.`
    : 'They have none yet.';
  const life = context.memory.trim()
    ? `\n\nWhat you know about ${name}:\n${context.memory.trim()}`
    : '';
  const reached = context.reached.length
    ? `\n\nThings they said lately while talking in ${lang.name} (often half in ${home.name}, where they reached for words they didn't have): ${context.reached.join(' / ')}`
    : '';
  const task =
    ask.kind === 'asked'
      ? `They want to be able to say: "${ask.want}". Write the card, or the two or three cards, that let them say it plainly.`
      : `Write the next ${ask.n}, continuing from there, favouring what their life and their recent reaching call for.`;
  return `Help ${name} reach the point where they can say anything they mean in plain, basic ${lang.name} by talking around it, the way two friends get by with simple words: this thing is like that one but small; I want something good, not bad; I don't understand, what does that mean? They learn by ear, and spelling doesn't matter to them.

Build that core as spoken chunks they can say whole, in the casual register friends use aloud rather than textbook grammar (Lewis's lexical approach): start from the semantic primes every language shares (Wierzbicka) and the small paraphrasing core behind Ogden's Basic English, in the order that lets them say the most, soonest, with the phrases that keep a conversation going (asking what something means, asking to hear it again or slower, saying they didn't follow) coming early.

For each card give the chunk as a native speaker says it, ${sounds}${reading}, and the short, natural ${home.name} they would say in the same moment: the app reads that as the cue, they answer in ${lang.name}, and then hear the chunk.

${known}${life}${reached}

${task}`;
}

const batchSchema = z.object({
  cards: z.array(
    z.object({
      phrase: z.string().describe('The chunk as a native speaker says it'),
      sounds: z
        .string()
        .describe('How it sounds, respelled for a reader of the home language, or empty'),
      reading: z.string().describe('Japanese only: the phrase in hiragana; otherwise empty'),
      cue: z
        .string()
        .describe('The natural cue in the home language, short enough to say in one go'),
    }),
  ),
});

/** Their recent words in this language's conversations, for the writer to build on. */
async function reachedFor(userId: string, code: string): Promise<string[]> {
  const rows = await db
    .select({ text: turns.text })
    .from(turns)
    .innerJoin(conversations, eq(conversations.id, turns.conversationId))
    .where(
      and(
        eq(conversations.userId, userId),
        eq(conversations.language, code),
        eq(turns.role, 'user'),
      ),
    )
    .orderBy(desc(turns.at))
    .limit(30);
  return rows.map((r) => r.text);
}

/** Writes cards and stores them after the last one; returns how many were added. */
export async function writeCards(
  user: User,
  code: string,
  stack: Stack,
  bill: Bill,
  ask: Ask,
): Promise<number> {
  const lang = languageOf(code);
  const home = languageOf(user.homeLanguage);
  const have = await db
    .select({ phrase: cards.phrase })
    .from(cards)
    .where(and(eq(cards.userId, user.id), eq(cards.language, code)))
    .orderBy(asc(cards.rank));
  const prompt = cardsPrompt(
    lang,
    home,
    user.callName || 'them',
    have.map((h) => h.phrase),
    {
      memory: user.memory,
      reached: await reachedFor(user.id, code),
    },
    ask,
  );
  const gw = await gateway();
  const write = (model: string) =>
    metered(bill, 'cards', model, async () => {
      const r = await generateText({
        model: gw(model),
        prompt,
        output: Output.object({ schema: batchSchema }),
        maxOutputTokens: 8000,
        providerOptions: quick(model),
        abortSignal: AbortSignal.timeout(200_000),
      });
      return {
        value: r.output,
        costUsd: gatewayCost(r.providerMetadata),
        units: { inputTokens: r.usage.inputTokens ?? 0, outputTokens: r.usage.outputTokens ?? 0 },
      };
    });
  const output = await write(stack.writer).catch(() =>
    stack.writerFallback === stack.writer
      ? Promise.reject(new Error('Card writing failed'))
      : write(stack.writerFallback),
  );

  const known = new Set(have.map((h) => h.phrase.trim().toLowerCase()));
  const fresh = output.cards.filter(
    (c) => c.phrase.trim() && c.cue.trim() && !known.has(c.phrase.trim().toLowerCase()),
  );
  if (!fresh.length) return 0;
  const [{ top }] = await db
    .select({ top: max(cards.rank) })
    .from(cards)
    .where(and(eq(cards.userId, user.id), eq(cards.language, code)));
  await db.insert(cards).values(
    fresh.map((c, i) => ({
      userId: user.id,
      language: code,
      rank: (top ?? 0) + 1 + i,
      phrase: c.phrase.trim(),
      sounds: c.sounds.trim(),
      reading: lang.script === 'japanese' ? c.reading.trim() : '',
      cue: c.cue.trim(),
      cueLanguage: home.code,
      source: ask.kind === 'asked' ? 'asked' : 'plan',
    })),
  );
  return fresh.length;
}
