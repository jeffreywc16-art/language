'use server';

import { cookies } from 'next/headers';
import { signIn, signOut } from '@/auth';
import { INVITE_COOKIE } from '@/lib/auth/admit';
import { sign } from '@/lib/auth/signed';

export async function signInWithGoogle() {
  await signIn('google', { redirectTo: '/' });
}

/** Carries the invite through Google sign-in in a short-lived signed cookie (set here, never on page load). */
export async function signInWithInvite(code: string) {
  (await cookies()).set(INVITE_COOKIE, sign(code, 30 * 60_000), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 60,
  });
  await signIn('google', { redirectTo: '/welcome' });
}

export async function signOutAction() {
  await signOut({ redirectTo: '/' });
}
