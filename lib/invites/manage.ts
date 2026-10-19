import 'server-only';
import { randomBytes } from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '@/lib/db';
import { invites, users } from '@/lib/db/schema';
import { getConfig } from '@/lib/config.server';
import { grantFor } from '@/lib/money/math';
import { grantedThisMonth } from '@/lib/invites/join';
import { notFound } from '@/lib/http';

// Everyone can make as many single-use invite links as they like (Jack,
// 2026-10-15). What they cost Jack is bounded by the month's free-credit
// budget (lib/invites/join.ts) and the daily basic budget (lib/money).

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
const newCode = () => [...randomBytes(10)].map((b) => ALPHABET[b % ALPHABET.length]).join('');

export async function createInvite(userId: string, creditMicros?: number): Promise<string> {
  const { inviteCreditMicros } = await getConfig();
  const code = newCode();
  await db
    .insert(invites)
    .values({ code, createdBy: userId, creditMicros: creditMicros ?? inviteCreditMicros });
  return code;
}

export type InviteRow = {
  code: string;
  state: 'open' | 'used' | 'revoked';
  usedBy: string | null;
  at: Date;
};

export async function invitesOf(userId: string): Promise<InviteRow[]> {
  const joined = alias(users, 'joined');
  const rows = await db
    .select({
      code: invites.code,
      usedAt: invites.usedAt,
      revokedAt: invites.revokedAt,
      createdAt: invites.createdAt,
      name: joined.name,
    })
    .from(invites)
    .leftJoin(joined, eq(joined.id, invites.usedBy))
    .where(eq(invites.createdBy, userId))
    .orderBy(desc(invites.createdAt));
  return rows.map((r) => ({
    code: r.code,
    state: r.usedAt ? 'used' : r.revokedAt ? 'revoked' : 'open',
    usedBy: r.name,
    at: r.usedAt ?? r.revokedAt ?? r.createdAt,
  }));
}

export async function revokeInvite(userId: string, code: string) {
  const done = await db
    .update(invites)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(invites.code, code),
        eq(invites.createdBy, userId),
        isNull(invites.usedAt),
        isNull(invites.revokedAt),
      ),
    )
    .returning({ code: invites.code });
  if (!done.length) throw notFound('No open invite with that code');
}

export type InviteView =
  | { state: 'open'; inviter: string; creditMicros: number }
  | { state: 'used' | 'revoked' | 'unknown' };

/** What the invite page shows: who invited them and the credit available right now. */
export async function viewInvite(code: string): Promise<InviteView> {
  const [row] = await db
    .select({ invite: invites, inviter: users.name })
    .from(invites)
    .innerJoin(users, eq(users.id, invites.createdBy))
    .where(eq(invites.code, code));
  if (!row) return { state: 'unknown' };
  if (row.invite.usedAt) return { state: 'used' };
  if (row.invite.revokedAt) return { state: 'revoked' };
  const { freeBudgetMicros } = await getConfig();
  return {
    state: 'open',
    inviter: row.inviter.split(' ')[0] || 'A friend',
    creditMicros: grantFor(row.invite.creditMicros, freeBudgetMicros, await grantedThisMonth()),
  };
}
