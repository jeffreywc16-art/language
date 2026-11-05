import { DrizzleQueryError } from 'drizzle-orm';
import { SERVER_DOWN } from '@/lib/result';

// The database could not be reached: server down is its own state, worded
// apart from a bug (code-quality 15). Worked out in Macro Tracker
// (2026-11-04) and shared by every app with a database (one-way-kit).

/**
 * The client every app makes, so a dead database answers in seconds, not a
 * minute. postgres.js waits longer before each reconnect after a failure
 * (3^n/100 s, up to 20 s), counted across the whole client and reset only by
 * a connect that works: ten failed queries made the next ten take 20 s on ten
 * connections and 154 s on one (Balance, 2026-11-05). With no wait, a down
 * database costs one quick refusal per query.
 */
export const CLIENT_OPTIONS = { connect_timeout: 10, backoff: () => 0 } as const;

// The network's codes, postgres.js's own, and Postgres's for a connection
// lost or refused (class 08, a shutdown, no room for one more).
const UNREACHED = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
  'CONNECT_TIMEOUT',
  'CONNECTION_CLOSED',
  'CONNECTION_ENDED',
  'CONNECTION_DESTROYED',
  '57P01',
  '57P02',
  '57P03',
  '53300',
]);

/** Whether an error, or one it wraps, means the database was not reached. */
export function unreached(e: unknown, depth = 0): boolean {
  if (!e || typeof e !== 'object' || depth > 4) return false;
  const { code, cause, errors } = e as { code?: unknown; cause?: unknown; errors?: unknown };
  if (typeof code === 'string' && (UNREACHED.has(code) || code.startsWith('08'))) return true;
  if (Array.isArray(errors) && errors.some((x) => unreached(x, depth + 1))) return true;
  return unreached(cause, depth + 1);
}

// A page that throws keeps its error's digest on the way to the browser
// (Next respects one already set), while the message is hidden there. Every
// query fails as a DrizzleQueryError around the driver's error, so its digest
// says SERVER_DOWN when that error means the database was not reached;
// components/Problem.tsx's PageError reads it. Any other error gets Next's own
// digest, written through the setter. tests/unreached.test.ts fails if a
// drizzle upgrade stops this working.
Object.defineProperty(DrizzleQueryError.prototype, 'digest', {
  configurable: true,
  get(this: DrizzleQueryError) {
    return unreached(this.cause) ? SERVER_DOWN : undefined;
  },
  set(this: DrizzleQueryError, value: unknown) {
    Object.defineProperty(this, 'digest', {
      value,
      writable: true,
      configurable: true,
      enumerable: true,
    });
  },
});
