import 'server-only';
import { and, asc, eq, gt, isNull, lt, or, sql } from 'drizzle-orm';
import { generateText } from 'ai';
import { db } from '@/lib/db';
import { conversations, turns, users } from '@/lib/db/schema';
import { gateway, quick } from '@/lib/ai/gateway';
import { gatewayCost, metered } from '@/lib/money/meter';
import { billFor } from '@/lib/money/tier';
import { RESUME_MS } from '@/lib/talk/conversations';
import { languageOf } from '@/lib/languages';
import type { User } from '@/lib/auth/session';

// One markdown note per person, rewritten when a conversation ends (idle half
// an hour, or they started another). One pass per person at a time: a lease on
// their row is claimed before the model call, and the note is written only if
// they haven't edited it meanwhile.

const LEASE_MS = 5 * 60_000;

export function memoryPrompt(
  name: string,
  note: string,
  talks: { language: string; lines: string[] }[],
) {
  const body = talks
    .map((t) => `A conversation in ${languageOf(t.language).name}:\n${t.lines.join('\n')}`)
    .join('\n\n');
  return `You keep the notes a good friend keeps about ${name}, so that the next conversation picks up where life left off. Rewrite the note below to take in the conversations that follow it.

Keep what a friend would remember: who ${name} is, the people and events in their life and how they feel about them, what's coming up, threads worth picking up, and how they're doing in each language they're learning (what they reach for, what they've got). Let newer facts replace older ones ("they broke up" replaces the relationship), compress what has faded, and keep it to what fits on a page. Write it as plain markdown for yourself, in English.

The note so far:
${note.trim() || '(nothing yet)'}

${body}

Reply with the whole new note and nothing else.`;
}

/** Conversations that have ended and haven't been folded into the note since their last turn. */
function pendingFilter(userId: string) {
  const ended = new Date(Date.now() - RESUME_MS);
  return and(
    eq(conversations.userId, userId),
    or(isNull(conversations.memorizedAt), lt(conversations.memorizedAt, conversations.lastTurnAt)),
    lt(conversations.lastTurnAt, ended),
  );
}

/** People with ended, unfolded conversations, for the cron. */
export async function peopleWithPending(): Promise<string[]> {
  const ended = new Date(Date.now() - RESUME_MS);
  const rows = await db
    .selectDistinct({ userId: conversations.userId })
    .from(conversations)
    .innerJoin(users, eq(users.id, conversations.userId))
    .where(
      and(
        isNull(users.deletedAt),
        or(
          isNull(conversations.memorizedAt),
          lt(conversations.memorizedAt, conversations.lastTurnAt),
        ),
        lt(conversations.lastTurnAt, ended),
      ),
    );
  return rows.map((r) => r.userId);
}

/** Folds this person's ended conversations into their note. Safe to call twice at once. */
export async function remember(userId: string, opts: { include?: string } = {}): Promise<void> {
  const now = new Date();
  const [claimed] = await db
    .update(users)
    .set({ memorizingUntil: new Date(now.getTime() + LEASE_MS) })
    .where(
      and(
        eq(users.id, userId),
        isNull(users.deletedAt),
        or(isNull(users.memorizingUntil), lt(users.memorizingUntil, now)),
      ),
    )
    .returning();
  if (!claimed) return;
  try {
    await fold(claimed, opts.include);
  } finally {
    await db.update(users).set({ memorizingUntil: null }).where(eq(users.id, userId));
  }
}

async function fold(user: User, include?: string) {
  const unfolded = or(
    isNull(conversations.memorizedAt),
    lt(conversations.memorizedAt, conversations.lastTurnAt),
  );
  const filter = include
    ? and(eq(conversations.userId, user.id), eq(conversations.id, include), unfolded)
    : pendingFilter(user.id);
  const pending = await db
    .select()
    .from(conversations)
    .where(filter)
    .orderBy(asc(conversations.lastTurnAt))
    .limit(10);
  if (!pending.length) return;
  // A pass costs a little; skip it (to retry later) when basic mode is resting.
  const { stack, bill } = await billFor(user, 'answer').catch(() => ({ stack: null, bill: null }));
  if (!stack || !bill) return;

  const talks: { language: string; lines: string[] }[] = [];
  for (const c of pending) {
    const rows = await db
      .select()
      .from(turns)
      .where(eq(turns.conversationId, c.id))
      .orderBy(asc(turns.at));
    const lines = rows.map(
      (t) => `${t.role === 'partner' ? 'Friend' : user.callName || 'Them'}: ${t.text}`,
    );
    if (lines.length) talks.push({ language: c.language, lines });
  }
  const startedAt = new Date();
  if (talks.length) {
    const gw = await gateway();
    const note = await metered(bill, 'memory', stack.memoryWriter, async () => {
      const r = await generateText({
        model: gw(stack.memoryWriter),
        prompt: memoryPrompt(user.callName || 'them', user.memory, talks),
        maxOutputTokens: 3000,
        providerOptions: quick(stack.memoryWriter),
        abortSignal: AbortSignal.timeout(120_000),
      });
      return {
        value: r.text.trim(),
        costUsd: gatewayCost(r.providerMetadata),
        units: { inputTokens: r.usage.inputTokens ?? 0, outputTokens: r.usage.outputTokens ?? 0 },
      };
    });
    // Written only if they haven't edited the note since we read it.
    const unchanged = user.memoryAt ? eq(users.memoryAt, user.memoryAt) : isNull(users.memoryAt);
    const [saved] = await db
      .update(users)
      .set({ memory: note, memoryAt: new Date() })
      .where(and(eq(users.id, user.id), unchanged))
      .returning({ id: users.id });
    if (!saved) return; // They edited it meanwhile; the next pass starts from their version.
  }
  for (const c of pending)
    await db
      .update(conversations)
      .set({ memorizedAt: startedAt })
      .where(and(eq(conversations.id, c.id), gt(sql`${startedAt}`, conversations.lastTurnAt)));
}
