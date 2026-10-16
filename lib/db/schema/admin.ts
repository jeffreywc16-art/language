import { integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { Config } from '@/lib/config';

/** Jack's knobs (lib/config.ts): model defaults, markup, invite credit, budgets. One row. */
export const settings = pgTable('settings', {
  id: integer('id').primaryKey().default(1),
  config: jsonb('config').$type<Partial<Config>>().notNull().default({}),
});

/** Clips Jack records on /bakeoff, and what each transcriber heard. Admin only. */
export const clips = pgTable('clips', {
  id: uuid('id').primaryKey().defaultRandom(),
  audioPath: text('audio_path').notNull(),
  mime: text('mime').notNull(),
  seconds: integer('seconds'),
  results: jsonb('results')
    .$type<Record<string, { text: string; ms: number; error?: string }>>()
    .notNull()
    .default({}),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
});
