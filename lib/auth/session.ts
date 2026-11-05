import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import type { Session } from 'next-auth';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { verify } from '@/lib/auth/signed';
import { userFields, type User } from '@/lib/people/user';
import { forbidden, unauthorized } from '@/lib/http';

export type { User };

/** The staging end-to-end runner's signed-in user (app/api/e2e/signin). */
export const E2E_COOKIE = 'blethery-e2e';

/**
 * The signed-in person, read once per request; null if signed out, unknown or
 * deleted. Development can sign in as anyone with DEV_USER (an email); the
 * staging deployment honours the end-to-end cookie. Neither works in production.
 */
export const currentUser = cache(async (): Promise<User | null> =>
  personFrom(await auth(), (await cookies()).get(E2E_COOKIE)?.value),
);

/**
 * The person a request carries (its session, or the staging runner's cookie),
 * if they are still here: one way for pages (currentUser) and for proxy.ts,
 * which reads it before any page can stream. Signed out, no database read.
 */
export async function personFrom(
  session: Session | null,
  e2e: string | undefined,
): Promise<User | null> {
  const id = await signedInId(session, e2e);
  if (!id) return null;
  const [row] = await db.select(userFields).from(users).where(eq(users.id, id));
  return row && !row.deletedAt ? row : null;
}

async function signedInId(session: Session | null, e2e: string | undefined) {
  if (process.env.NODE_ENV === 'development' && process.env.DEV_USER) {
    const id = await userIdByEmail(process.env.DEV_USER);
    if (id) return id;
  }
  if (process.env.VERCEL_ENV === 'preview') {
    const runner = verify(e2e);
    if (runner) return runner;
  }
  return session?.user?.id ?? null;
}

/** The staging end-to-end runner's test person, by email (app/api/e2e/signin). */
export async function userIdByEmail(email: string): Promise<string | undefined> {
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  return row?.id;
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!user.isAdmin) throw forbidden();
  return user;
}
