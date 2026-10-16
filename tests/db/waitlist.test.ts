import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { invites, ledger, users, waitlist } from '@/lib/db/schema';
import { admit } from '@/lib/auth/admit';
import { letIn, waiting } from '@/lib/invites/waitlist';
import { cleanUp, person } from './people';

// No invite cookie: this is someone signing in cold.
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, delete: () => {} }),
}));

describe('the waitlist', async () => {
  const jack = await person({ isAdmin: true });
  const stranger = {
    googleId: randomUUID(),
    email: `Test-${randomUUID()}@Example.com`,
    emailVerified: true,
    name: 'Keen Stranger',
    image: null,
  };

  afterAll(async () => {
    await db.delete(waitlist).where(eq(waitlist.email, stranger.email.toLowerCase()));
    const joined = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.invitedBy, jack.id));
    for (const j of joined) {
      await db.delete(ledger).where(eq(ledger.userId, j.id));
      await db.update(invites).set({ usedBy: null }).where(eq(invites.usedBy, j.id));
      await db.delete(users).where(eq(users.id, j.id));
    }
    await cleanUp();
  });

  it('turns them away onto the list, then lets them in once Jack says so', async () => {
    expect(await admit(stranger)).toEqual({ refuse: 'no-invite' });
    expect(await admit(stranger)).toEqual({ refuse: 'no-invite' });
    const row = (await waiting()).find((w) => w.email === stranger.email.toLowerCase());
    expect(row).toMatchObject({ tries: 2, letIn: false });

    await letIn(jack.id, stranger.email);
    const result = await admit(stranger);
    expect(result).toHaveProperty('userId');
    expect((await waiting()).some((w) => w.email === stranger.email.toLowerCase())).toBe(false);
  });
});
