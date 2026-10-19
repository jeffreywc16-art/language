import 'server-only';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { invites, waitlist } from '@/lib/db/schema';
import { createInvite } from '@/lib/invites/manage';
import { getConfig } from '@/lib/config.server';
import { notFound } from '@/lib/http';
import type { Person } from '@/lib/invites/join';

// The waitlist (lib/db/schema/people.ts). Emails are kept lowercased.

const key = (email: string) => email.trim().toLowerCase();

/** Turned away: put them on the list, or count another try. */
export async function joinWaitlist(p: Person) {
  await db
    .insert(waitlist)
    .values({ email: key(p.email), name: p.name })
    .onConflictDoUpdate({
      target: waitlist.email,
      set: { name: p.name, tries: sql`${waitlist.tries} + 1`, lastAt: new Date() },
    });
}

/** The invite Jack attached when he let them in, if he has and it's still open. */
export async function waitingInvite(email: string): Promise<string | null> {
  const [row] = await db
    .select({ code: invites.code })
    .from(waitlist)
    .innerJoin(invites, eq(invites.code, waitlist.inviteCode))
    .where(and(eq(waitlist.email, key(email)), isNull(invites.usedAt), isNull(invites.revokedAt)));
  return row?.code ?? null;
}

export async function leaveWaitlist(email: string) {
  await db.delete(waitlist).where(eq(waitlist.email, key(email)));
}

/** Jack lets someone in: an invite of his with the waitlist's starter credit, used the next time they sign in. */
export async function letIn(adminId: string, email: string) {
  const [row] = await db
    .select({ code: waitlist.inviteCode })
    .from(waitlist)
    .where(eq(waitlist.email, key(email)));
  if (!row) throw notFound('Not on the waitlist');
  if (row.code) return;
  const code = await createInvite(adminId, (await getConfig()).waitlistCreditMicros);
  await db
    .update(waitlist)
    .set({ inviteCode: code })
    .where(eq(waitlist.email, key(email)));
}

export type Waiting = { email: string; name: string; tries: number; lastAt: Date; letIn: boolean };

export async function waiting(): Promise<Waiting[]> {
  const rows = await db.select().from(waitlist).orderBy(desc(waitlist.lastAt));
  return rows.map((r) => ({
    email: r.email,
    name: r.name,
    tries: r.tries,
    lastAt: r.lastAt,
    letIn: !!r.inviteCode,
  }));
}
