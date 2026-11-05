import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { ChangedSince, HttpError } from '@/lib/http';
import { requireAdmin, requireUser, type User } from '@/lib/auth/session';
import { caught, ok, REASON, refusal, stale, type Result } from '@/lib/result';

// The only place sign-in is checked and errors become answers. Every API
// route is `route(...)` (or `open(...)` when it authenticates itself, like the
// Stripe webhook and the cron), every server action `action(...)`. Echo had the
// same try/catch in 35 places; nothing else in this app catches for these
// reasons. lib/door.ts lists every route and page with the guard it uses.

type Opts = { admin?: boolean };

function toResponse(e: unknown): Response {
  if (e instanceof HttpError) return new Response(e.message, { status: e.status });
  console.error('[route]', e);
  return new Response(REASON.unexpected, { status: 500 });
}

/** An API route that needs a signed-in person. */
export function route<P = Record<string, string>>(
  handler: (req: Request, ctx: { user: User; params: P }) => Promise<Response>,
  opts: Opts = {},
) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      const user = await (opts.admin ? requireAdmin() : requireUser());
      return await handler(req, { user, params: await ctx.params });
    } catch (e) {
      return toResponse(e);
    }
  };
}

/** An API route that authenticates itself (signature, secret) or is public. */
export function open<P = Record<string, string>>(
  handler: (req: Request, ctx: { params: P }) => Promise<Response>,
) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      return await handler(req, { params: await ctx.params });
    } catch (e) {
      return toResponse(e);
    }
  };
}

/**
 * A server action. Next masks thrown messages in production, so a refusal
 * (HttpError) comes back as its reason; anything else is logged and comes
 * back as REASON.unexpected, so the screen says so instead of crashing. A
 * redirect (signing out) still goes through.
 */
export function action<A extends unknown[], T>(
  fn: (user: User, ...args: A) => Promise<T>,
  opts: Opts = {},
) {
  return async (...args: A): Promise<Result<T>> => {
    try {
      const user = await (opts.admin ? requireAdmin() : requireUser());
      return ok(await fn(user, ...args));
    } catch (e) {
      unstable_rethrow(e);
      if (e instanceof ChangedSince) return stale(e.message, e.newer);
      if (e instanceof HttpError) return refusal(e.message);
      return caught(e);
    }
  };
}
