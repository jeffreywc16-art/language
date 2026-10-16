'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { action } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { originOf } from '@/lib/stripe/client';
import { cardSetupUrl } from '@/lib/stripe/cards';
import { topUpNow, type TopUpResult } from '@/lib/stripe/charge';
import { savePrefs } from '@/lib/people/profile';
import { createInvite, invitesOf, revokeInvite } from '@/lib/invites/manage';

/** One tap: $10 on the saved card, or Stripe's page when the bank wants a confirmation. */
export const topUp = action(async (user, requestKey: string): Promise<TopUpResult> => {
  // The key comes from the button press, so a double tap is one charge.
  const key = /^[\w-]{8,64}$/.test(requestKey) ? requestKey : randomUUID();
  const r = await topUpNow(user, await originOf(), `tap-${user.id}-${key}`);
  revalidatePath('/', 'layout');
  return r;
});

/** Stripe's page for saving or changing the card; it comes back to `returnTo`. */
export const startCardSetup = action(async (user, returnTo: string) => {
  const to = ['/welcome', '/settings', '/credit'].includes(returnTo) ? returnTo : '/settings';
  return cardSetupUrl(user, await originOf(), to);
});

export const setAutoTopUp = action(async (user, on: boolean) => {
  if (on && !user.card) throw badRequest('Add a card first');
  await savePrefs(user.id, user.prefs, { autoTopUp: on, autoTopUpStopped: undefined });
  revalidatePath('/settings');
  revalidatePath('/credit');
});

/** For the page Stripe sends them back to, to wait on the webhook. */
export const balanceNow = action(async (user) => user.balanceMicros);

export const newInvite = action(async (user) => {
  const code = await createInvite(user.id);
  revalidatePath('/invites');
  return code;
});

export const myInvites = action(async (user) => invitesOf(user.id));

export const cancelInvite = action(async (user, code: string) => {
  await revokeInvite(user.id, code);
  revalidatePath('/invites');
});
