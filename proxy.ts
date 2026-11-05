import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { E2E_COOKIE, personFrom, type User } from '@/lib/auth/session';
import { adminOnly, strangerMaySee } from '@/lib/door';

// Someone not signed in (no cookie, a broken or expired one, or one for an
// account since deleted), asking for any page but home and the open ones,
// gets one answer whatever the address, real or made up: 404, and the
// landing page (security rule 9). A friend asking for one of Jack's pages
// gets what a friend's made-up address gets: 404, "Nothing here". Every page
// also checks for itself (lib/auth/page.ts, the real gate), but a page
// streams behind its wait, so that answer would arrive after a 200 had gone
// out; this answers first. Signed out costs no database read; signed in, one.
//
// Not a gate: routes answer for themselves (401), an action says "Sign in
// first" (and signing in is one), and a file is a file. Those pass, and the
// matcher leaves them out.
export const proxy = auth(async (req) => {
  const path = req.nextUrl.pathname;
  if (req.headers.has('next-action') || strangerMaySee(path)) return NextResponse.next();
  let person: User | null;
  try {
    person = await personFrom(req.auth, req.cookies.get(E2E_COOKIE)?.value);
  } catch {
    // The database can't be reached: the page says so itself (PageError).
    return NextResponse.next();
  }
  // Home, which shows them the landing page, answered as nowhere (404). Not
  // app/not-found.tsx: it is also every static page's boundary, so it can't
  // read who is asking.
  if (!person) return NextResponse.rewrite(new URL('/', req.url), { status: 404 });
  // A folder starting with _ is never a route: app/not-found.tsx's answer.
  if (adminOnly(path) && !person.isAdmin)
    return NextResponse.rewrite(new URL('/_nowhere', req.url));
  return NextResponse.next();
});

export const config = {
  // Pages only: not the API, Next's own files, or anything named like a file
  // (the icons, manifest.json, sw.js).
  matcher: ['/((?!api/|_next/|.*\\.[^/]*$).*)'],
};
