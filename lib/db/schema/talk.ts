import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './people';

const at = (name: string) => timestamp(name, { withTimezone: true });

/** One sitting in one language. `memorized_at` marks when lib/memory last folded it in. */
export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    language: text('language').notNull(),
    startedAt: at('started_at').notNull().defaultNow(),
    lastTurnAt: at('last_turn_at').notNull().defaultNow(),
    memorizedAt: at('memorized_at'),
  },
  (t) => [index('conversations_user_last').on(t.userId, t.lastTurnAt)],
);

/** One piece of a line: its exact text, and the word it is, if any. */
export type Segment = { t: string; w: Word | null };
export type Word = { lemma: string; reading: string };
/** Words that mean the same thing across a turn, coloured alike: a stretch of one line (from `at`, `len` long) in pair group `g` (lib/talk/marks.ts). */
export type Mark = { at: number; len: number; g: number };
/** A user turn marks what they said and the recast; a partner turn marks its reply. */
export type Marks = { said?: Mark[]; recast?: Mark[]; reply?: Mark[] };

/** Turns are scoped through their conversation's owner. */
export const turns = pgTable(
  'turns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    // 'user' (what they said, plus the recast) or 'partner'.
    role: text('role').notNull(),
    text: text('text').notNull(),
    segments: jsonb('segments').$type<Segment[] | null>(),
    recast: text('recast'),
    recastSegments: jsonb('recast_segments').$type<Segment[] | null>(),
    marks: jsonb('marks').$type<Marks | null>(),
    // A partner turn's feeling, as the dragon beside it shows it.
    feeling: text('feeling'),
    audioPath: text('audio_path'),
    models: jsonb('models').$type<Record<string, string>>(),
    timings: jsonb('timings').$type<Record<string, number>>(),
    at: at('at').notNull().defaultNow(),
  },
  (t) => [index('turns_conversation').on(t.conversationId, t.at)],
);
