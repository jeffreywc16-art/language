'use server';

import { revalidatePath } from 'next/cache';
import { action } from '@/lib/auth/wrap';
import { adjustCredit as adjust } from '@/lib/admin/credit';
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
  async (_user, userId: string, micros: number, note: string, key: string) => {
    await adjust(userId, micros, note, key);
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
    await savePrefs(user.id, { forceBasic: on });
    revalidatePath('/', 'layout');
  },
  { admin: true },
);
