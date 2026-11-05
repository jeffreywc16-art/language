import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import type { Session } from 'next-auth';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { verify } from '@/lib/auth/signed';
import { forbidden, unauthorized } from '@/lib/http';

export type User = typeof users.$inferSelect;

/** The staging end-to-end runner's signed-in user (app/api/e2e/signin). */
export const E2E_COOKIE = 'blethery-e2e';

/**
 * The signed-in person, read once per request; null if signed out, unknown or
 * deleted. Development can sign in as anyone with DEV_USER (an email); the
 * staging deployment honours the end-to-end cookie. Neither works in production.
 */
export const currentUser = cache(async (): Promise<User | null> => {
  const id = await signedInId();
  if (!id) return null;
  const [row] = await db.select().from(users).where(eq(users.id, id));
  return row && !row.deletedAt ? row : null;
});

/**
 * Whether a request claims a person, from what it carries alone, before any
 * database read: the proxy's first look (proxy.ts), so a stranger is answered
 * before a page can stream. The same three ways in as signedInId(); who it
 * really is, and whether they are still here, is currentUser()'s to say.
 */
export function claimsPerson(session: Session | null, e2e: string | undefined): boolean {
  if (process.env.NODE_ENV === 'development' && process.env.DEV_USER) return true;
  if (process.env.VERCEL_ENV === 'preview' && verify(e2e)) return true;
  return !!session?.user?.id;
}

async function signedInId(): Promise<string | null> {
  if (process.env.NODE_ENV === 'development' && process.env.DEV_USER) {
    const id = await userIdByEmail(process.env.DEV_USER);
    if (id) return id;
  }
  if (process.env.VERCEL_ENV === 'preview') {
    const e2e = verify((await cookies()).get(E2E_COOKIE)?.value);
    if (e2e) return e2e;
  }
  return (await auth())?.user?.id ?? null;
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
