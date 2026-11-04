import { unstable_rethrow } from 'next/navigation';

// The one shape a thing that can fail answers with: what it made, or a reason
// a person can read (one-way-kit). Server code raises a refusal by throwing
// an HttpError (lib/http.ts); the wrappers in lib/auth/wrap.ts are the only
// place it becomes this shape (an action) or a response (a route). A browser
// call settles into it, so every wait ends and has something to say.

/** Why a caller may act on a failure, beyond showing its reason. */
export type FailCode =
  // Basic mode is used up for today (lib/money/tier.ts): the reason ends in
  // 'your-day' or 'everyone', and the screen rests instead of failing.
  'resting';

export type Failure = { ok: false; reason: string; code?: FailCode };
export type Result<T = undefined> = { ok: true; data: T } | Failure;

/** The reasons said in more than one place, so they are said one way. */
export const REASON = {
  signedOut: 'Sign in first',
  offline: 'Couldn’t reach Blethery. Check your connection and try again.',
  unexpected: 'Something went wrong. Try again.',
} as const;

export function ok<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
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
  return fail(reason);
}

/**
 * A server action called from the browser, which may never answer (the
 * connection drops, the deployment changed under an open tab): turned into a
 * Result, so every caller ends its wait and has something to say. A
 * redirect (signing out after deleting the account) is not a failure: Next
 * rejects with it so its boundary can navigate, so it is passed on.
 */
export function settled<T>(call: Promise<Result<T>>): Promise<Result<T>> {
  return call.catch((e: unknown) => {
    unstable_rethrow(e);
    return fail(REASON.offline);
  });
}

/**
 * A browser call to the app's own API: the response when the route answered
 * OK, else the route's reason (`code: 'resting'` when basic mode is used up),
 * or REASON.offline when the connection dropped.
 */
export async function reach(url: string, init?: RequestInit): Promise<Result<Response>> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    return fail(REASON.offline);
  }
  if (res.ok) return ok(res);
  const said = await res.text().catch(() => '');
  // A platform error page is HTML, not a reason anyone wrote.
  const reason = said && !said.trimStart().startsWith('<') ? said : REASON.unexpected;
  // A 429 is basic mode resting only when the app said so (lib/money/tier.ts),
  // not when a platform's rate limit answered.
  return fail(reason, res.status === 429 && said.startsWith('resting:') ? 'resting' : undefined);
}
