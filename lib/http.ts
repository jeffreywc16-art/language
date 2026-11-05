import type { Resting } from '@/lib/money/math';
import { REASON, restingCode } from '@/lib/result';

// The one error type routes and actions throw on purpose. The wrappers in
// lib/auth turn it into a response; anything else is a bug and becomes a 500.

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * A save refused because what it replaces changed since the screen showed it.
 * `newer` is what is there now; action() answers it as stale() (lib/result.ts).
 */
export class ChangedSince extends HttpError {
  constructor(readonly newer: string) {
    super(409, REASON.changed);
  }
}

export const badRequest = (message = 'Bad request') => new HttpError(400, message);
export const notFound = (message = 'Not found') => new HttpError(404, message);
export const forbidden = (message = 'Forbidden') => new HttpError(403, message);
export const unauthorized = () => new HttpError(401, REASON.signedOut);
/** Something switched off on purpose (top-ups before Stripe was set up). */
export const unavailable = (message: string) => new HttpError(503, message);
/** Out of basic mode for today, or out of the shared basic budget (lib/money/tier.ts). */
export const resting = (why: Resting) => new HttpError(429, restingCode(why));

/** Returns the row or throws a 404, so "not yours" and "not there" look the same. */
export function found<T>(row: T | undefined | null, what = 'Not found'): T {
  if (row == null) throw notFound(what);
  return row;
}
