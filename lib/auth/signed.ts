import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

// Small signed values for cookies (the invite a friend is signing in with; the
// staging end-to-end user). HMAC over the value and its expiry with AUTH_SECRET.

function mac(body: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET is not set');
  return createHmac('sha256', secret).update(body).digest('base64url');
}

export function sign(value: string, ttlMs: number): string {
  const body = `${value}.${Date.now() + ttlMs}`;
  return `${body}.${mac(body)}`;
}

/**
 * Whether a machine's secret matches: false when the secret isn't set (so an
 * unset CRON_SECRET never lets "Bearer undefined" in), compared in constant time.
 */
export function sameSecret(given: string | null, secret: string | undefined): boolean {
  if (!secret || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The value, or null if the signature is wrong or it has expired. */
export function verify(signed: string | undefined): string | null {
  if (!signed) return null;
  const cut = signed.lastIndexOf('.');
  if (cut < 0) return null;
  const body = signed.slice(0, cut);
  const given = Buffer.from(signed.slice(cut + 1));
  const want = Buffer.from(mac(body));
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  const dot = body.lastIndexOf('.');
  if (Number(body.slice(dot + 1)) < Date.now()) return null;
  return body.slice(0, dot);
}
