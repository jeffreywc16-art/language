import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { invites, ledger, settings, users } from '@/lib/db/schema';
import { joinWithInvite, grantedThisMonth } from '@/lib/invites/join';
import { cleanUp, person } from './people';

const google = () => ({
  googleId: randomUUID(),
  email: `test-${randomUUID()}@example.com`,
  name: 'New Friend',
  image: null,
});

describe('joining with an invite', async () => {
  const host = await person();
  let saved: unknown;

  beforeAll(async () => {
    const [row] = await db.select().from(settings).where(eq(settings.id, 1));
    saved = row?.config ?? {};
  });
  afterAll(async () => {
    await db
      .update(settings)
      .set({ config: saved as never })
      .where(eq(settings.id, 1));
    // People who joined are cleaned with their inviter's invites; remove their rows too.
    const joined = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.invitedBy, host.id));
    for (const j of joined) {
      await db.delete(ledger).where(eq(ledger.userId, j.id));
      await db.update(invites).set({ usedBy: null }).where(eq(invites.usedBy, j.id));
      await db.delete(users).where(eq(users.id, j.id));
    }
    await cleanUp();
  });

  const invite = async (credit = 10_000_000) => {
    const code = `t${randomUUID().slice(0, 12)}`;
    await db.insert(invites).values({ code, createdBy: host.id, creditMicros: credit });
    return code;
  };

  it('two people racing for one code: exactly one gets in', async () => {
    const code = await invite();
    const results = await Promise.all([
      joinWithInvite(code, google()),
      joinWithInvite(code, google()),
    ]);
    expect(results.filter(Boolean).length).toBe(1);
  });

  it('grants what the month’s budget still allows: full, then partial, then nothing', async () => {
    const already = await grantedThisMonth();
    await db
      .insert(settings)
      .values({ id: 1, config: { freeBudgetMicros: already + 15_000_000 } })
      .onConflictDoUpdate({
        target: settings.id,
        set: { config: { freeBudgetMicros: already + 15_000_000 } },
      });
    const balances = [];
    for (let i = 0; i < 3; i++) {
      const id = await joinWithInvite(await invite(), google());
      const [u] = await db.select({ b: users.balanceMicros }).from(users).where(eq(users.id, id!));
      balances.push(u.b);
    }
    expect(balances).toEqual([10_000_000, 5_000_000, 0]);
  });

  it('a revoked or unknown code lets nobody in', async () => {
    const code = await invite();
    await db.update(invites).set({ revokedAt: new Date() }).where(eq(invites.code, code));
    expect(await joinWithInvite(code, google())).toBeNull();
    expect(await joinWithInvite('nope', google())).toBeNull();
  });
});
