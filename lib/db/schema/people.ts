import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Prefs } from '@/lib/ai/prefs';

const at = (name: string) => timestamp(name, { withTimezone: true });

/** The card on file, enough to show it ("Visa •••• 4242") and to charge it. */
export type SavedCard = { paymentMethod: string; brand: string; last4: string };

/**
 * One person. Their credit is worked out from the ledger and ai_calls
 * (lib/money/balance.ts), never stored here; `memory` is their note
 * (lib/memory). A deleted person keeps an anonymized row so the money history
 * stays whole.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    name: text('name').notNull().default(''),
    callName: text('call_name').notNull().default(''),
    image: text('image'),
    homeLanguage: text('home_language').notNull().default('en'),
    /** Their own day, for basic-mode limits (saved from the browser at onboarding). */
    timeZone: text('time_zone').notNull().default('UTC'),
    isAdmin: boolean('is_admin').notNull().default(false),
    billingExempt: boolean('billing_exempt').notNull().default(false),
    /**
     * Superseded 2026-11-05: the running balance every write used to nudge. No
     * longer written or read (the balance is lib/money/balance.ts); it agreed
     * with the rows for everyone that day. Kept until Jack says it can go.
     */
    supersededBalanceMicros: bigint('balance_micros', { mode: 'number' }).notNull().default(0),
    invitedBy: uuid('invited_by'),
    /** Their Stripe customer, which holds the card saved at sign-up (lib/stripe/cards.ts). */
    stripeCustomerId: text('stripe_customer_id'),
    card: jsonb('card').$type<SavedCard | null>(),
    /** When auto top-up last tried; at most one try per window (lib/stripe/auto.ts). */
    autoTopUpAt: at('auto_top_up_at'),
    prefs: jsonb('prefs').$type<Prefs>().notNull().default({}),
    memory: text('memory').notNull().default(''),
    memoryAt: at('memory_at'),
    memorizingUntil: at('memorizing_until'),
    onboardedAt: at('onboarded_at'),
    deletedAt: at('deleted_at'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('users_email').on(t.email)],
);

/** A sign-in identity (Google today) pointing at a person. */
export const accounts = pgTable(
  'accounts',
  {
    provider: text('provider').notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

/** The languages someone is learning, in their order, with their own words for their level. */
export const userLanguages = pgTable(
  'user_languages',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    level: text('level').notNull().default(''),
    position: integer('position').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.code] })],
);

/** Single-use invite links. Each carries free credit when the monthly budget allows. */
export const invites = pgTable(
  'invites',
  {
    code: text('code').primaryKey(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    creditMicros: bigint('credit_micros', { mode: 'number' }).notNull(),
    usedBy: uuid('used_by').references(() => users.id),
    usedAt: at('used_at'),
    revokedAt: at('revoked_at'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [index('invites_created_by').on(t.createdBy)],
);

/**
 * People sign-in turned away for want of an invite, by Google email (Jack,
 * 2026-10-16: "maybe we should have a wait list"). Letting one in attaches an
 * invite of Jack's, which their next sign-in uses; the row goes once they join.
 */
export const waitlist = pgTable('waitlist', {
  email: text('email').primaryKey(),
  name: text('name').notNull().default(''),
  tries: integer('tries').notNull().default(1),
  inviteCode: text('invite_code').references(() => invites.code),
  firstAt: at('first_at').notNull().defaultNow(),
  lastAt: at('last_at').notNull().defaultNow(),
});
