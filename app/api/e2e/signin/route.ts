import { cookies } from 'next/headers';
import { open } from '@/lib/auth/wrap';
import { found, notFound, unauthorized } from '@/lib/http';
import { sameSecret, sign } from '@/lib/auth/signed';
import { E2E_COOKIE, userIdByEmail } from '@/lib/auth/session';

// Staging only: signs the end-to-end runner in as a test user in
// blethery_test, since a headless browser can't do Google sign-in. Does not
// exist anywhere but a preview deployment, and needs E2E_SECRET.
export const POST = open(async (req) => {
  if (process.env.VERCEL_ENV !== 'preview') throw notFound();
  if (!sameSecret(req.headers.get('x-e2e-secret'), process.env.E2E_SECRET)) throw unauthorized();
  const { email } = (await req.json()) as { email?: string };
  const id = found(await userIdByEmail(String(email)));
  (await cookies()).set(E2E_COOKIE, sign(id, 6 * 3600_000), {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
  });
  return Response.json({ ok: true });
});
