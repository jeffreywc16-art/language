import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { accounts, users } from '@/lib/db/schema';
import { joinWithInvite, type Person } from '@/lib/invites/join';
import { verify } from '@/lib/auth/signed';
import { joinWaitlist, leaveWaitlist, waitingInvite } from '@/lib/invites/waitlist';

// Who may sign in: the whole authorization boundary for new people. An existing
// account; Jack (by his verified Google email); or someone carrying a valid
// unused invite, from a friend's link or from Jack letting them off the
// waitlist. Everyone else goes on the waitlist, before any account exists.

export const INVITE_COOKIE = 'blethery-invite';

export type Admission = { userId: string } | { refuse: 'no-invite' | 'invite-used' };

export async function admit(p: Person & { emailVerified: boolean }): Promise<Admission> {
  const [known] = await db
    .select({ userId: accounts.userId, deletedAt: users.deletedAt })
    .from(accounts)
    .innerJoin(users, eq(users.id, accounts.userId))
    .where(and(eq(accounts.provider, 'google'), eq(accounts.providerAccountId, p.googleId)));
  if (known && !known.deletedAt) return { userId: known.userId };

  const admin = process.env.ADMIN_EMAIL?.toLowerCase();
  if (admin && p.emailVerified && p.email.toLowerCase() === admin)
    return { userId: await ensureAdmin(p) };

  const linked = verify((await cookies()).get(INVITE_COOKIE)?.value);
  const code = linked ?? (p.emailVerified ? await waitingInvite(p.email) : null);
  if (!code) {
    await joinWaitlist(p);
    return { refuse: 'no-invite' };
  }
  const userId = await joinWithInvite(code, p);
  if (linked) (await cookies()).delete(INVITE_COOKIE);
  if (!userId) return { refuse: 'invite-used' };
  await leaveWaitlist(p.email);
  return { userId };
}

/** Our user id for a Google account, once admit() has let it in. */
export async function accountUser(provider: string, providerAccountId: string) {
  const [row] = await db
    .select({ userId: accounts.userId })
    .from(accounts)
    .where(and(eq(accounts.provider, provider), eq(accounts.providerAccountId, providerAccountId)));
  return row?.userId;
}

/** Jack's row: found by email (e.g. made by a script) or created; never charged. */
async function ensureAdmin(p: Person): Promise<string> {
  return db.transaction(async (tx) => {
    let [user] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, p.email), isNull(users.deletedAt)));
    if (!user)
      [user] = await tx
        .insert(users)
        .values({
          email: p.email,
          name: p.name,
          callName: p.name.split(' ')[0] ?? '',
          image: p.image,
          isAdmin: true,
          billingExempt: true,
        })
        .returning({ id: users.id });
    else
      await tx
        .update(users)
        .set({ isAdmin: true, billingExempt: true })
        .where(eq(users.id, user.id));
    await tx
      .insert(accounts)
      .values({ provider: 'google', providerAccountId: p.googleId, userId: user.id })
      .onConflictDoNothing();
    return user.id;
  });
}
