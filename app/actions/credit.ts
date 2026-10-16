'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { action } from '@/lib/auth/wrap';
import { checkoutUrl } from '@/lib/stripe/client';
import { createInvite, invitesOf, revokeInvite } from '@/lib/invites/manage';

/** Where to send them to pay $10. */
export const topUp = action(async (user) => {
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
  return checkoutUrl(user.id, user.email, origin);
});

/** For the success page to wait on the webhook. */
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
