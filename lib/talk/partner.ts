import 'server-only';
import { Output, streamText, type ModelMessage } from 'ai';
import { z } from 'zod';
import { gateway, quick } from '@/lib/ai/gateway';
import type { Language } from '@/lib/languages';
import { FEELINGS } from '@/lib/talk/feelings';

// The partner: a friend who talks with someone in one language. One streamed,
// structured call per turn, `reply` first so the voice starts while the recast
// and the word list are still being written. Prompt rules (Jack's): one goal,
// named frameworks, no examples, no word counts, no rule lists.

export type Person = {
  callName: string;
  home: Language;
  /** Their own words for how they're doing in this language. */
  level: string;
  /** Their memory note (lib/memory). */
  memory: string;
};

const READING: Record<Language['reading'], string> = {
  none: 'an empty reading',
  pinyin: 'its reading in pinyin with tone marks, as pronounced in this sentence',
  kana: 'its reading in hiragana',
  romanized: 'its reading in Revised Romanization',
};

export function partnerPrompt(lang: Language, p: Person): string {
  const name = p.callName || 'your friend';
  const spacing =
    lang.script === 'han' || lang.script === 'japanese'
      ? ` ${lang.name} has no spaces between words; take words as a native reader would split them, never single characters of a longer word.`
      : '';
  const level = p.level ? `\n\nHow ${name} describes their ${lang.name}: "${p.level}".` : '';
  const memory = p.memory.trim()
    ? `\n\nWhat you remember about ${name} from earlier conversations, in your own notes:\n${p.memory.trim()}`
    : '';
  return `You are ${name}'s friend, and the two of you talk in ${lang.name}. It is the only language you ever say anything in, words bilingual speakers often leave in English included. ${name} is becoming conversational in it by talking with you. They speak however they can, in ${lang.name}, in ${p.home.name}, or in a mix with other languages; understand all of it and answer in ${lang.name}.

Talk the way a good friend does over coffee: curious about their day, how they feel and what is on their mind; sharing your own reactions and stories; asking things. Reflecting back what you heard, as a good listener does (Rogers), is a big part of how you talk, and it also hands them their own thought in ${lang.name}: when they reached for a word in another language, use the ${lang.name} word for it in your reply wherever it fits, so they hear it in use straight away. Pitch your ${lang.name} one step past what they just managed themselves (Krashen's i+1): simple and clear when they are reaching, richer and more idiomatic as they grow. If they seem lost, carry on as a friend would and say it another way. Speak, never write: the spoken register of ${lang.name} as people actually use it aloud with friends (Carter & McCarthy's spoken grammar), with its contractions, fragments, fillers and everyday phrases, never textbook or written prose. Say what a friend says in one breath.${level}${memory}

What they say reaches you through speech recognition, which mishears accents and the switch between languages. Listen the way a friend does to a learner on a bad line: by what makes sense in your conversation. When a word comes through odd but sounds like one either of you has just used, take it to be that word, and answer what they most likely meant.

Also give back what they just said to you, as a natural speaker of ${lang.name} would have said it out loud, in that same casual spoken register (a recast, Lyster & Ranta); when they spoke another language, it is how they would say it in ${lang.name} alone, every borrowed word included, and names in the form ${lang.name} speakers use for them; when they already said it that way, it is simply their words again, never yours. Then show them what changed, the way a teacher circles words in matching colours: pair each word or phrase of theirs that the recast puts differently (one they borrowed from another language, or one a native speaker wouldn't choose) with the words that took its place in the recast, and with the words in your reply that mean the same thing, if your reply has them. A pair always means the same thing, never merely something related.

Name the feeling of this moment, as your face would show it while you answer: what they told you and how you feel about it. Calm is for when nothing much is felt.

Then list the content words of your reply, and of the recast, in the order they appear, each written exactly as it appears in the line.${spacing} Each gets its dictionary form and ${READING[lang.reading]}. Small grammatical words are left out.`;
}

const word = z.object({
  surface: z.string().describe('The word exactly as it appears in the line'),
  lemma: z.string().describe('Dictionary form, in the conversation language'),
  reading: z.string().describe('Reading if the language uses one, else empty'),
});

const match = z.object({
  theirs: z.string().describe('Their words, exactly as they appear in what they said'),
  recast: z.string().describe('The words that took their place, exactly as written in the recast'),
  reply: z
    .string()
    .describe('The words in your reply that mean the same, exactly as written there, or empty'),
});

export const turnSchema = z.object({
  reply: z.string().describe('Your turn, in the conversation language'),
  recast: z.string().describe('What they just said, as a native speaker would say it'),
  matches: z.array(match),
  feeling: z.enum(FEELINGS).describe('The feeling of this moment, as your face shows it'),
  replyWords: z.array(word),
  recastWords: z.array(word),
});

export type TurnOut = z.infer<typeof turnSchema>;
export type RawWord = z.infer<typeof word>;
export type RawMatch = z.infer<typeof match>;

export async function partnerStream(
  model: string,
  lang: Language,
  person: Person,
  messages: ModelMessage[],
  onError: (e: unknown) => void,
) {
  const gw = await gateway();
  return streamText({
    model: gw(model),
    system: partnerPrompt(lang, person),
    messages,
    output: Output.object({ schema: turnSchema }),
    maxOutputTokens: 4000,
    providerOptions: quick(model),
    abortSignal: AbortSignal.timeout(90_000),
    onError: ({ error }) => onError(error),
  });
}
