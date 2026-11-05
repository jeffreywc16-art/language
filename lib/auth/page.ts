import 'server-only';
import { notFound } from 'next/navigation';
import { currentUser, type User } from '@/lib/auth/session';

// For pages: someone signed out (or not Jack, on admin pages) gets what an
// address that leads nowhere gets, so no one can tell a real page from a
// made-up one (security rule 9): app/not-found.tsx shows the signed-out the
// landing page, and a friend "Nothing here". Pages render alongside their
// layout, so they can't rely on it. proxy.ts answers strangers first; this
// is the gate. Routes and actions use lib/auth/wrap.ts instead.
export async function pageUser(opts: { admin?: boolean } = {}): Promise<User> {
  const user = await currentUser();
  if (!user || (opts.admin && !user.isAdmin)) notFound();
  return user;
}
