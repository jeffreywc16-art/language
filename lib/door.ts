// What a request may reach, and what stops it: the one list. Every route and
// page guards itself; this file says how each one does, and tests/door.test.ts
// holds the list to the code: every route.ts and page.tsx under app/ is here,
// and each makes the call its guard names. In front of the pages, proxy.ts
// answers a stranger with what a made-up address gets, unless the page is one
// strangerMaySee() names (security rule 9).
// Opening a door means adding it here, with why. Server actions are held the
// same way by the test: every one is action(...), so it signs the person in.
//
// Guards (lib/auth):
//   person     signed in: route(), pageUser(), or currentUser() where signed
//              out has its own screen; everything they reach is scoped to them
//   admin      Jack: route(..., { admin: true }), pageUser({ admin: true })
//   secret     a machine's secret, sameSecret() (the cron, the staging runner)
//   signature  Stripe's signature on the webhook
//   open       nothing; `why` says why that is safe

export type Guard = 'person' | 'admin' | 'secret' | 'signature' | 'open';

/** `landing`: a stranger sees this page too (home shows them the landing page). */
export type Door = { file: string; guard: Guard; why: string; landing?: true };

export const DOORS: Door[] = [
  {
    file: 'app/(app)/page.tsx',
    guard: 'person',
    why: 'Talk; signed out, the layout shows Landing',
    landing: true,
  },
  { file: 'app/(app)/cards/page.tsx', guard: 'person', why: 'their cards' },
  { file: 'app/(app)/cards/deck/page.tsx', guard: 'person', why: 'their deck' },
  { file: 'app/(app)/credit/page.tsx', guard: 'person', why: 'their credit' },
  { file: 'app/(app)/invites/page.tsx', guard: 'person', why: 'their invites' },
  { file: 'app/(app)/me/page.tsx', guard: 'person', why: 'their memory note' },
  { file: 'app/(app)/settings/page.tsx', guard: 'person', why: 'their settings' },
  { file: 'app/welcome/page.tsx', guard: 'person', why: 'onboarding, once signed in' },
  { file: 'app/(app)/admin/page.tsx', guard: 'admin', why: 'everyone and the money' },
  { file: 'app/(app)/bakeoff/page.tsx', guard: 'admin', why: "Jack's own voice clips" },
  {
    file: 'app/(public)/i/[code]/page.tsx',
    guard: 'open',
    why: "an invite link: the inviter's first name and the credit, for a random code",
  },
  { file: 'app/(public)/install/page.tsx', guard: 'open', why: 'how to add it to a home screen' },
  { file: 'app/(public)/no-invite/page.tsx', guard: 'open', why: 'why sign-in was refused' },
  { file: 'app/(public)/privacy/page.tsx', guard: 'open', why: 'the privacy policy' },
  { file: 'app/(public)/terms/page.tsx', guard: 'open', why: 'the terms' },
  { file: 'app/api/auth/[...nextauth]/route.ts', guard: 'open', why: 'sign-in itself' },
  { file: 'app/robots.ts', guard: 'open', why: 'the crawler rules: opens nothing' },
  {
    file: 'app/api/version/route.ts',
    guard: 'open',
    why: 'the build stamp: opens nothing, and an open tab must be able to ask',
  },
  {
    file: 'app/api/cards/attempt/route.ts',
    guard: 'person',
    why: 'checks an answer to their card',
  },
  { file: 'app/api/cards/write/route.ts', guard: 'person', why: 'writes cards into their deck' },
  { file: 'app/api/recordings/[kind]/[id]/route.ts', guard: 'person', why: 'their own recordings' },
  { file: 'app/api/stripe/card/route.ts', guard: 'person', why: 'keeps the card they just saved' },
  { file: 'app/api/turn/route.ts', guard: 'person', why: 'a turn in their conversation' },
  { file: 'app/api/voice/route.ts', guard: 'person', why: 'speaks a line for them' },
  { file: 'app/api/clips/route.ts', guard: 'admin', why: 'records a bake-off clip' },
  { file: 'app/api/clips/[id]/audio/route.ts', guard: 'admin', why: 'plays a bake-off clip' },
  { file: 'app/api/clips/[id]/run/route.ts', guard: 'admin', why: 'runs a transcriber on a clip' },
  { file: 'app/api/cron/memory/route.ts', guard: 'secret', why: "Vercel's cron, CRON_SECRET" },
  {
    file: 'app/api/e2e/signin/route.ts',
    guard: 'secret',
    why: 'the staging runner, E2E_SECRET, preview deployments only',
  },
  {
    file: 'app/api/stripe/webhook/route.ts',
    guard: 'signature',
    why: 'Stripe telling us money moved',
  },
];

/** The call a file must make to hold its guard. */
export const GUARD_CALL: Record<Exclude<Guard, 'open'>, RegExp> = {
  person: /\b(route(<[^>]*>)?\(|pageUser\(\)|currentUser\(\))/,
  // A route's every route(...) call ending in { admin: true } is counted by the test.
  admin: /\bpageUser\(\{ admin: true \}\)|\broute(<[^>]*>)?\(/,
  secret: /\bsameSecret\(/,
  signature: /\.constructEventAsync\(/,
};

/** The address a page file answers, as a pattern: groups dropped, a [param] any one segment. */
function pathOf(file: string): RegExp {
  const path = file
    .replace(/^app/, '')
    .replace(/\/\([^/]+\)/g, '')
    .replace(/\/page\.tsx$/, '')
    .replace(/\[[^\]]+\]/g, '[^/]+');
  return new RegExp(`^${path || '/'}$`);
}

const ADMIN_PAGES = DOORS.filter((d) => /\/page\.tsx$/.test(d.file) && d.guard === 'admin').map(
  (d) => pathOf(d.file),
);

/** Whether this page is Jack's alone: anyone else gets what a made-up address gets (proxy.ts). */
export function adminOnly(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return ADMIN_PAGES.some((p) => p.test(path));
}

const STRANGER_PAGES = DOORS.filter(
  (d) => /\/page\.tsx$/.test(d.file) && (d.guard === 'open' || d.landing),
).map((d) => pathOf(d.file));

/**
 * Whether someone not signed in may be shown this page: the open pages and
 * home. Any other address, real or made up, answers them as nowhere does
 * (proxy.ts), so a stranger can't tell which exist.
 */
export function strangerMaySee(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return STRANGER_PAGES.some((p) => p.test(path));
}
