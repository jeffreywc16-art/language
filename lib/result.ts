import { unstable_rethrow } from 'next/navigation';
import type { Resting } from '@/lib/money/math';

// The one shape a thing that can fail answers with: what it made, or a reason
// a person can read (one-way-kit). Server code raises a refusal by throwing
// an HttpError (lib/http.ts); the wrappers in lib/auth/wrap.ts are the only
// place it becomes this shape (an action) or a response (a route). A browser
// call settles into it, so every wait ends and has something to say.

/**
 * Why a caller may act on a failure, beyond showing its reason. Basic mode
 * used up for today (lib/money/tier.ts) travels as this code, so a screen
 * can rest instead of failing; its reason is already the sentence.
 */
export type FailCode =
  | `resting:${Resting}`
  // It changed somewhere else since the screen showed it (stale()): the
  // screen offers Keep mine and Show the newer one (components/ui/Problem.tsx).
  | 'stale';

export type Failure = {
  ok: false;
  reason: string;
  code?: FailCode;
  /** With 'stale': what it says now. A Keep mine save names it as what it
   *  replaces, so a third change in between is refused again. */
  newer?: string;
};
export type Result<T = undefined> = { ok: true; data: T } | Failure;

/** The reasons said in more than one place, so they are said one way. */
export const REASON = {
  signedOut: 'Sign in first',
  offline: 'Couldn’t reach Blethery. Check your connection and try again.',
  // The server was reached but could not answer: it, or its database, is
  // down. Kept apart from offline so a friend knows their connection is fine.
  serverDown: 'The server didn’t answer. Try again in a moment.',
  // No answer in time. It may still have gone through, so a retry is not
  // offered blind (owner, 2026-11-04).
  noAnswer: 'Still no answer. It may have gone through, so look before trying again.',
  unexpected: 'Something went wrong. Try again.',
  // The AI services refuse every call when Jack's account with them runs dry
  // (2026-11-05: every turn failed as "Something went wrong").
  aiUnpaid:
    'Blethery can’t reach its AI right now: Jack needs to top up the account. Try again later.',
  notSaved: 'Could not save that.',
  // A save over something changed since the screen showed it (your friend
  // rewriting the note after a conversation, another tab): nothing saved.
  changed: 'This changed somewhere else since this page opened, so yours wasn’t saved.',
  resting: {
    'your-day': 'You’ve used today’s basic mode. It comes back at midnight your time.',
    everyone: 'Basic mode is resting for everyone today. It comes back at midnight UTC.',
  },
} as const;

/**
 * The digest a page's error carries to the browser when the database could
 * not be reached (set in lib/db/unreached.ts, read by PageError): the one
 * thing about a thrown error that survives the trip in production.
 */
export const SERVER_DOWN = 'server-down';

/** What a refusal says when basic mode is resting: a code, never shown (lib/http.ts raises it). */
export const restingCode = (why: Resting): FailCode => `resting:${why}`;

/** Which rest a refusal's words or a failure's code name, if any. */
export function restingOf(said: string | undefined): Resting | null {
  return said === restingCode('your-day')
    ? 'your-day'
    : said === restingCode('everyone')
      ? 'everyone'
      : null;
}

/**
 * A refusal the app raised on purpose (an HttpError's words), as a person
 * reads it: a resting code becomes its sentence and keeps the code, so the
 * raw code never reaches a screen. Routes (via reach) and actions both come
 * through here.
 */
export function refusal(said: string): Failure {
  const why = restingOf(said);
  return why ? fail(REASON.resting[why], restingCode(why)) : fail(said);
}

export function ok<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
}

/** Refused: it changed since the screen showed it, and `newer` is what it says now. */
export function stale(reason: string, newer: string): Failure {
  return { ok: false, reason, code: 'stale', newer };
}

export function fail(reason: string, code?: FailCode): Failure {
  return code ? { ok: false, reason, code } : { ok: false, reason };
}

/**
 * Something that threw where it was not expected to: logged for `vercel
 * logs` (the raw error never reaches the screen), answered with the reason.
 */
export function caught(e: unknown, reason: string = REASON.unexpected): Failure {
  console.error(`[failed] ${reason}`, e);
  // A database that could not be reached is said as such, not as the
  // write's own reason, so the owner knows to wait rather than fix it.
  return fail(serverDown(e) ? REASON.serverDown : aiUnpaid(e) ? REASON.aiUnpaid : reason);
}

/** The AI Gateway refusing for want of credit (402), anywhere in the cause chain. */
function aiUnpaid(e: unknown): boolean {
  for (let c = e as { statusCode?: number; cause?: unknown } | undefined, i = 0; c && i < 5; i++) {
    if (c.statusCode === 402) return true;
    c = c.cause as typeof c;
  }
  return false;
}

/** How long a call from the browser may take before its wait ends. */
const PATIENCE_MS = 45_000;

/**
 * The slow calls' patience: each is its route's maxDuration plus 15 seconds,
 * since by then the platform has stopped the call and no answer is coming.
 * A turn and its voice wait on the models; writing cards waits on a model
 * writing a whole set.
 */
export const PATIENCE = {
  turn: 315_000,
  voice: 75_000,
  cardCheck: 75_000,
  cardWrite: 315_000,
  clipSave: 75_000,
  clipRun: 135_000,
} as const;

/**
 * A server action called from the browser, which may never answer (the
 * connection drops, the deployment changed under an open tab, a cold
 * database hangs): turned into a Result, so every caller ends its wait and
 * has something true to say. A redirect (signing out after deleting the
 * account) is not a failure: Next rejects with it so its boundary can
 * navigate, so it is passed on.
 */
export function settled<T>(call: Promise<Result<T>>, patience = PATIENCE_MS): Promise<Result<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Result<T>>((resolve) => {
    timer = setTimeout(() => resolve(fail(REASON.noAnswer)), patience);
  });
  const answered = call.catch((e: unknown) => {
    unstable_rethrow(e);
    return fail(whyFailed(e));
  });
  return Promise.race([answered, late]).finally(() => clearTimeout(timer));
}

/**
 * Why a call failed: fetch rejects with a TypeError when the network is
 * gone; a server whose database could not be reached sends the SERVER_DOWN
 * digest with its error (lib/db/unreached.ts); anything else threw for its
 * own reason, and is said as not saved, never as the server being down. A
 * fetch carries no digest and rejects only when the connection drops or the
 * wait is cut, so the app's own routes keep the server-down words for that.
 */
function whyFailed(e: unknown, otherwise: string = REASON.notSaved): string {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (offline || e instanceof TypeError) return REASON.offline;
  return serverDown(e) ? REASON.serverDown : otherwise;
}

/** Whether an error carries the SERVER_DOWN digest (lib/db/unreached.ts). */
function serverDown(e: unknown): boolean {
  return (e as { digest?: unknown } | null)?.digest === SERVER_DOWN;
}

/**
 * A browser call to the app's own API: the response when the route answered
 * OK, else the route's reason (with a resting code when basic mode is used
 * up), REASON.offline when the connection dropped, REASON.serverDown when the
 * server could not answer, or REASON.noAnswer when nothing came in time.
 */
export async function reach(
  url: string,
  init?: RequestInit,
  patience = PATIENCE_MS,
): Promise<Result<Response>> {
  const late = new AbortController();
  const timer = setTimeout(() => late.abort(), patience);
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: late.signal });
  } catch (e) {
    return fail(late.signal.aborted ? REASON.noAnswer : whyFailed(e, REASON.serverDown));
  } finally {
    clearTimeout(timer);
  }
  if (res.ok) return ok(res);
  const said = await res.text().catch(() => '');
  // A platform error page is HTML, not a reason anyone wrote.
  if (!said || said.trimStart().startsWith('<')) return fail(REASON.serverDown);
  // Basic mode is resting only when the app said so exactly (a platform's
  // rate limit says something else).
  return refusal(said);
}
