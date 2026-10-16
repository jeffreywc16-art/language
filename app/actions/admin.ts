'use server';

import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { ledger, users } from '@/lib/db/schema';
import { action } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { saveConfig } from '@/lib/config.server';
import type { Config } from '@/lib/config';
import { savePrefs } from '@/lib/people/profile';
import { letIn } from '@/lib/invites/waitlist';

export const updateConfig = action(
  async (_user, patch: Partial<Config>) => {
    await saveConfig(patch);
    revalidatePath('/admin');
  },
  { admin: true },
);

/** A manual grant or correction (also how a won dispute is put back). */
export const adjustCredit = action(
  async (_user, userId: string, micros: number, note: string) => {
    if (!Number.isInteger(micros) || micros === 0)
      throw badRequest('Amount must be a whole number of micro-dollars');
    await db.transaction(async (tx) => {
      await tx
        .insert(ledger)
        .values({ userId, micros, kind: 'adjust', ref: randomUUID(), note: note.slice(0, 300) });
      await tx
        .update(users)
        .set({ balanceMicros: sql`${users.balanceMicros} + ${micros}` })
        .where(eq(users.id, userId));
    });
    revalidatePath('/admin');
  },
  { admin: true },
);

/** Lets someone off the waitlist: their next sign-in gets them in. */
export const letInFromWaitlist = action(
  async (user, email: string) => {
    await letIn(user.id, email);
    revalidatePath('/admin');
  },
  { admin: true },
);

/** Jack's "try basic mode" switch. */
export const setForceBasic = action(
  async (user, on: boolean) => {
    await savePrefs(user.id, user.prefs, { forceBasic: on });
    revalidatePath('/', 'layout');
  },
  { admin: true },
);
