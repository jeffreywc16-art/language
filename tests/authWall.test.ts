import { beforeEach, describe, expect, it, vi } from 'vitest';

// Every server action refuses someone signed out before it touches the
// database. The actions are found, not listed: a hand list missed 18 of 65
// in Protocol (2026-11-04). The database is a trap, so a forgotten check
// shows as a touch, not a connection attempt. Pages and routes are held by
// tests/door.test.ts; one person reaching another's things is held by
// tests/db/isolation.test.ts.
vi.mock('@/auth', () => ({ auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
// An empty cookie jar: no end-to-end runner's cookie either.
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));
const dbTouched = vi.fn();
vi.mock('@/lib/db', () => {
  const trap: object = new Proxy(
    {},
    {
      get(_t, prop) {
        dbTouched(String(prop));
        return () => trap;
      },
    },
  );
  return { db: trap };
});

import { auth } from '@/auth';
import { REASON } from '@/lib/result';

const mockAuth = vi.mocked(auth) as unknown as { mockResolvedValue: (value: null) => void };

// Signing in and out is what a signed-out browser does: the one open file.
const OPEN = new Set(['../app/actions/auth.ts']);

// Vite expands import.meta.glob at build time; Next's own types declare it
// without the eager overload, hence the cast.
const modules = import.meta.glob('../app/actions/*.ts', { eager: true }) as Record<
  string,
  Record<string, unknown>
>;
const actions = Object.entries(modules)
  .filter(([file]) => !OPEN.has(file))
  .flatMap(([file, exports]) =>
    Object.entries(exports)
      .filter(([, fn]) => typeof fn === 'function')
      .map(
        ([name, fn]) =>
          [
            `${file.replace('../app/actions/', '').replace('.ts', '')}.${name}`,
            () => (fn as (...a: unknown[]) => Promise<unknown>)({}, {}),
          ] as const,
      ),
  );

describe('the auth wall', () => {
  beforeEach(() => {
    // A preview deployment also honours the staging runner's cookie, so it
    // is the wider door: test that one, here and in Vercel's build alike.
    vi.stubEnv('VERCEL_ENV', 'preview');
    dbTouched.mockClear();
  });

  it('finds the actions', () => {
    expect(actions.length).toBeGreaterThan(0);
  });

  it.each(actions)('%s refuses someone signed out', async (_name, call) => {
    mockAuth.mockResolvedValue(null);
    expect(await call()).toEqual({ ok: false, reason: REASON.signedOut });
    expect(dbTouched).not.toHaveBeenCalled();
  });
});
