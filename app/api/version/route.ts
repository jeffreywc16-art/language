export const dynamic = 'force-dynamic';

// Which build is serving, for components/UpdateBanner.tsx (ported from
// Protocol). Public on purpose: a build stamp opens nothing, and a check that
// needs a session cannot run on the sign-in screen of a stale app.
export function GET() {
  return Response.json(
    { build: process.env.APP_BUILD ?? null },
    { headers: { 'cache-control': 'no-store' } },
  );
}
