import 'server-only';
import { HttpError } from '@/lib/http';
import { requireAdmin, requireUser, type User } from '@/lib/auth/session';

// The only place sign-in is checked and errors become responses. Every API
// route is `route(...)` (or `open(...)` when it authenticates itself, like the
// Stripe webhook and the cron), every server action `action(...)`. Echo had the
// same try/catch in 35 places; nothing else in this app catches for these
// reasons.

type Opts = { admin?: boolean };

function toResponse(e: unknown): Response {
  if (e instanceof HttpError) return new Response(e.message, { status: e.status });
  console.error('[route]', e);
  return new Response('Something went wrong', { status: 500 });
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

export type Result<T> = { ok: true; value: T } | { ok: false; error: string; status: number };

/**
 * A server action. Next masks thrown messages in production, so expected
 * failures (HttpError) come back as values the screen can show; anything else
 * is a bug and still throws.
 */
export function action<A extends unknown[], T>(
  fn: (user: User, ...args: A) => Promise<T>,
  opts: Opts = {},
) {
  return async (...args: A): Promise<Result<T>> => {
    try {
      const user = await (opts.admin ? requireAdmin() : requireUser());
      return { ok: true, value: await fn(user, ...args) };
    } catch (e) {
      if (e instanceof HttpError) return { ok: false, error: e.message, status: e.status };
      throw e;
    }
  };
}
