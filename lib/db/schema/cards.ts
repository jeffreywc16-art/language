import { boolean, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './people';

const at = (name: string) => timestamp(name, { withTimezone: true });

/**
 * Call-and-response cards (lib/cards): a spoken phrase, how it sounds to a reader
 * of the home language, and the home-language cue that calls for it. `step` is
 * its place on the day ladder; `due_at` null means not seen yet, taken in rank order.
 */
export const cards = pgTable(
  'cards',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    language: text('language').notNull(),
    rank: integer('rank').notNull(),
    phrase: text('phrase').notNull(),
    sounds: text('sounds').notNull().default(''),
    cue: text('cue').notNull(),
    /** The home language the cue was written in; a later change of home leaves old cards as they are. */
    cueLanguage: text('cue_language').notNull(),
    /** Japanese only: the phrase in kana, since transcribers may write kana where the card has kanji. */
    reading: text('reading').notNull().default(''),
    // 'plan' (the basic-speech deck), 'asked' ("I want to say") or 'conversation'.
    source: text('source').notNull().default('plan'),
    step: integer('step').notNull().default(0),
    dueAt: at('due_at'),
    seenAt: at('seen_at'),
    removedAt: at('removed_at'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('cards_user_language_due').on(t.userId, t.language, t.dueAt),
    index('cards_user_language_rank').on(t.userId, t.language, t.rank),
  ],
);

/**
 * Every answer to a card, with its audio, so a wrong verdict can be traced to the
 * audio, the transcriber or the matching (Echo, 2026-10-14).
 */
export const cardAttempts = pgTable(
  'card_attempts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    cardId: uuid('card_id').notNull(),
    phrase: text('phrase').notNull(),
    heard: text('heard').notNull(),
    ok: boolean('ok').notNull(),
    checker: text('checker').notNull(),
    ms: integer('ms').notNull(),
    bytes: integer('bytes').notNull(),
    audioPath: text('audio_path'),
    at: at('at').notNull().defaultNow(),
  },
  (t) => [index('card_attempts_user').on(t.userId, t.at)],
);
