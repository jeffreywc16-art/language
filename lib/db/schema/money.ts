import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './people';

const at = (name: string) => timestamp(name, { withTimezone: true });

/**
 * Money in: top-ups, invite grants, refunds (negative) and adjustments. Money out
 * is `ai_calls.charged_micros`. (kind, ref) is unique so a replayed webhook or a
 * redeemed invite can never credit twice.
 */
export const ledger = pgTable(
  'ledger',
  {
    id: serial('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    micros: bigint('micros', { mode: 'number' }).notNull(),
    // 'topup' | 'grant' | 'refund' | 'adjust'
    kind: text('kind').notNull(),
    ref: text('ref').notNull(),
    /** Ties top-ups, refunds and disputes of one payment together (lib/stripe). */
    paymentIntent: text('payment_intent'),
    note: text('note'),
    at: at('at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('ledger_kind_ref').on(t.kind, t.ref), index('ledger_user').on(t.userId)],
);

/**
 * Every call that leaves the app, failures included: what it cost us, what the
 * person was charged, and whether the cost was read or estimated.
 */
export const aiCalls = pgTable(
  'ai_calls',
  {
    id: serial('id').primaryKey(),
    userId: uuid('user_id').references(() => users.id),
    requestId: text('request_id'),
    job: text('job').notNull(),
    model: text('model').notNull(),
    // 'premium' | 'basic' | 'admin'
    tier: text('tier').notNull(),
    ok: boolean('ok').notNull(),
    reason: text('reason'),
    ms: integer('ms').notNull(),
    costMicros: bigint('cost_micros', { mode: 'number' }).notNull().default(0),
    chargedMicros: bigint('charged_micros', { mode: 'number' }).notNull().default(0),
    estimated: boolean('estimated').notNull().default(false),
    units: jsonb('units').$type<Record<string, number>>(),
    at: at('at').notNull().defaultNow(),
  },
  (t) => [index('ai_calls_user_at').on(t.userId, t.at), index('ai_calls_at').on(t.at)],
);
