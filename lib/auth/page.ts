import 'server-only';
import { redirect } from 'next/navigation';
import { currentUser, type User } from '@/lib/auth/session';

// For pages: someone signed out (or not Jack, on admin pages) is sent home,
// where the layout shows the landing page. Pages render alongside their
// layout, so they can't rely on it; and an error page is no way to say "sign
// in first". Routes and actions use lib/auth/wrap.ts instead.
export async function pageUser(opts: { admin?: boolean } = {}): Promise<User> {
  const user = await currentUser();
  if (!user || (opts.admin && !user.isAdmin)) redirect('/');
  return user;
}
