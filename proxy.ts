import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { claimsPerson, E2E_COOKIE } from '@/lib/auth/session';
import { strangerMaySee } from '@/lib/door';

// Someone not signed in, asking for any page but home and the open ones,
// gets one answer whatever the address, real or made up: 404, and the
// landing page (security rule 9). Every page also answers them with
// notFound() (lib/auth/page.ts, the real gate), but a page streams behind its
// wait, so that answer would arrive after a 200 had gone out; this answers
// first, from what the request carries. Signed in, a friend passes, and each
// page checks who they are.
//
// Not a gate: routes answer for themselves (401), an action says "Sign in
// first" (and signing in is one), and a file is a file. Those pass, and the
// matcher leaves them out.
export const proxy = auth((req) => {
  if (
    strangerMaySee(req.nextUrl.pathname) ||
    req.headers.has('next-action') ||
    claimsPerson(req.auth, req.cookies.get(E2E_COOKIE)?.value)
  )
    return NextResponse.next();
  // Home, which shows them the landing page, answered as nowhere (404). Not
  // app/not-found.tsx: it is also every static page's boundary, so it can't
  // read who is asking.
  return NextResponse.rewrite(new URL('/', req.url), { status: 404 });
});

export const config = {
  // Pages only: not the API, Next's own files, or anything named like a file
  // (the icons, manifest.json, sw.js).
  matcher: ['/((?!api/|_next/|.*\\.[^/]*$).*)'],
};
