import { Socket } from 'node:net';
import { DrizzleQueryError } from 'drizzle-orm';
import { PgDatabase } from 'drizzle-orm/pg-core';
import { SERVER_DOWN } from '@/lib/result';

// The database could not be reached: server down is its own state, worded
// apart from a bug (code-quality 15). Worked out in Macro Tracker
// (2026-11-04) and shared by every app with a database (one-way-kit).

/** How long, after a connect that never reached the database, the next ones fail at once. */
export const DOWN_FOR_MS = 5_000;
/** The code a connect refused that way carries. */
export const DOWN_JUST_NOW = 'DATABASE_DOWN_JUST_NOW';

let downUntil = 0;

type Where = { host: string[]; port: number[]; path?: string; connect_timeout?: number };

/**
 * Every connection's socket. An address that answers nothing at all costs a
 * whole connect timeout per try, and postgres.js tries again for each query
 * queued behind it: six queries on one connection waited a minute (Balance,
 * 2026-11-05). So once a connect fails without reaching the database, the
 * next ones fail at once for a few seconds; after that the next query tries
 * for real, so a database that has come back is found by the first page
 * after it. A connect that reaches it ends the wait.
 *
 * Handed back connected, the way postgres.js expects a socket of its own
 * making (it writes to one at once). A connect that fails hands back a
 * socket that fails instead: it takes postgres.js's first write and closes
 * a turn of the event loop later, so its usual failure path frees the
 * connection for the next query. Failing any sooner (a rejected promise, or
 * a close before that write) leaves the connection stuck, every later query
 * waiting forever. One host, as every app has.
 */
function socket({ host, port, path, connect_timeout = 10 }: Where): Promise<Socket> {
  if (Date.now() < downUntil)
    return Promise.resolve(
      failing(
        Object.assign(new Error('The database did not answer a moment ago'), {
          code: DOWN_JUST_NOW,
        }),
      ),
    );
  return new Promise((resolve) => {
    const s = new Socket();
    const failed = (e: Error) => {
      clearTimeout(timer);
      s.destroy();
      downUntil = Date.now() + DOWN_FOR_MS;
      resolve(failing(e));
    };
    const timer = setTimeout(
      () =>
        failed(
          Object.assign(new Error(`connect CONNECT_TIMEOUT ${host[0]}:${port[0]}`), {
            code: 'CONNECT_TIMEOUT',
          }),
        ),
      connect_timeout * 1000,
    );
    s.once('error', failed);
    s.once('connect', () => {
      clearTimeout(timer);
      s.removeListener('error', failed);
      downUntil = 0;
      // Read for the TLS server name, as on postgres.js's own socket.
      Object.assign(s, { host: host[0], port: port[0] });
      resolve(s);
    });
    if (path) s.connect(path);
    else s.connect(port[0], host[0]);
  });
}

/** A socket that never connects: it takes what is written and fails with `e`. */
function failing(e: Error): Socket {
  const s = new Socket();
  s.write = () => true;
  setImmediate(() => setImmediate(() => s.destroy(e)));
  return s;
}

/**
 * The client every app makes, so a dead database answers in seconds, not a
 * minute. postgres.js waits longer before each reconnect after a failure
 * (3^n/100 s, up to 20 s), counted across the whole client and reset only by
 * a connect that works: ten failed queries made the next ten take 20 s on ten
 * connections and 154 s on one (Balance, 2026-11-05). With no wait, a down
 * database costs one quick refusal per query, and `socket` makes the queries
 * behind a connect that failed fail with it.
 */
export const CLIENT_OPTIONS = { connect_timeout: 10, backoff: () => 0, socket } as const;

// The network's codes, postgres.js's own, ours above, and Postgres's for a
// connection lost or refused (class 08, a shutdown, no room for one more).
// 53000 is Neon refusing a project that has used up its compute hours ("Your
// account or project has exceeded the quota", Protocol's outage, 2026-10-19,
// from Vercel's logs): the database is there but will not answer.
const UNREACHED = new Set([
  DOWN_JUST_NOW,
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
  '53000',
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

/** `e`, carrying the SERVER_DOWN digest when it means the database was not
 *  reached and it carries no digest of its own yet. */
function tagged(e: unknown): unknown {
  if (unreached(e) && !(e as { digest?: unknown }).digest)
    Object.defineProperty(e, 'digest', {
      value: SERVER_DOWN,
      writable: true,
      configurable: true,
      enumerable: true,
    });
  return e;
}

// A transaction opens with the driver's own begin, outside drizzle's query
// error, so one that could not reach the database threw the driver's error
// bare: no digest, and the screen called it a bug (Balance, 2026-11-05).
// Every transaction's failure goes through tagged() instead, so no caller
// has to remember to.
const transaction = PgDatabase.prototype.transaction;
Object.defineProperty(PgDatabase.prototype, 'transaction', {
  configurable: true,
  writable: true,
  value: function (this: PgDatabase<never>, ...args: Parameters<typeof transaction>) {
    return transaction.apply(this, args).catch((e: unknown) => {
      throw tagged(e);
    });
  },
});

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
