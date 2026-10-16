import 'server-only';
import { and, eq, gte, isNull, sql } from 'drizzle-orm';
import { db, type Tx } from '@/lib/db';
import { accounts, invites, ledger, settings, users } from '@/lib/db/schema';
import { mergeConfig } from '@/lib/config';
import { grantFor } from '@/lib/money/math';

// Joining with an invite: claim the code, make the person, and grant what the
// month's free-credit budget still allows, all in one transaction. The
// settings row is locked so two people joining at once can't both spend the
// last of the budget; the code is claimed with a conditional update so two
// people racing for one code can't both win.

export type Person = { googleId: string; email: string; name: string; image: string | null };

const startOfUtcMonth = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

/** Free credit granted through invites this UTC month. */
export async function grantedThisMonth(q: Tx | typeof db = db): Promise<number> {
  const [{ total }] = await q
    .select({ total: sql<string>`coalesce(sum(${ledger.micros}), 0)` })
    .from(ledger)
    .where(and(eq(ledger.kind, 'grant'), gte(ledger.at, startOfUtcMonth())));
  return Number(total);
}

/** The new person's id, or null if the code is unknown, used or revoked. */
export async function joinWithInvite(code: string, p: Person): Promise<string | null> {
  return db.transaction(async (tx) => {
    await tx.insert(settings).values({ id: 1 }).onConflictDoNothing();
    const [row] = await tx.execute<{ config: unknown }>(
      sql`select config from settings where id = 1 for update`,
    );
    const config = mergeConfig(row?.config as never);

    const [invite] = await tx
      .update(invites)
      .set({ usedAt: new Date() })
      .where(and(eq(invites.code, code), isNull(invites.usedAt), isNull(invites.revokedAt)))
      .returning();
    if (!invite) return null;

    const [user] = await tx
      .insert(users)
      .values({
        email: p.email,
        name: p.name,
        callName: p.name.split(' ')[0] ?? '',
        image: p.image,
        invitedBy: invite.createdBy,
      })
      .returning({ id: users.id });
    await tx
      .insert(accounts)
      .values({ provider: 'google', providerAccountId: p.googleId, userId: user.id });
    await tx.update(invites).set({ usedBy: user.id }).where(eq(invites.code, code));

    const grant = grantFor(
      invite.creditMicros,
      config.freeBudgetMicros,
      await grantedThisMonth(tx),
    );
    if (grant > 0) {
      await tx.insert(ledger).values({ userId: user.id, micros: grant, kind: 'grant', ref: code });
      await tx.update(users).set({ balanceMicros: grant }).where(eq(users.id, user.id));
    }
    return user.id;
  });
}
