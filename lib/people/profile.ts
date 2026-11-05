import 'server-only';
import { and, asc, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { userLanguages, users } from '@/lib/db/schema';
import { isLanguage } from '@/lib/languages';
import { badRequest, ChangedSince } from '@/lib/http';
import type { Prefs } from '@/lib/ai/prefs';
import type { Learning } from '@/lib/people/learning';
import { isValidTimeZone } from '@/lib/day';

// Changing who someone is to the app: their name, languages, memory and
// choices. The same language rules hold at onboarding and in Settings: one
// home language and at least one other to learn. Removing a language hides
// its conversations and cards; nothing is deleted, and adding it back brings
// them back.

export function checkLanguages(home: string, learning: Learning[]): Learning[] {
  if (!isLanguage(home)) throw badRequest('Pick a home language');
  const seen = new Set<string>();
  const clean = learning
    .filter((l) => isLanguage(l.code) && l.code !== home && !seen.has(l.code) && seen.add(l.code))
    .map((l) => ({ code: l.code, level: (l.level ?? '').trim().slice(0, 300) }));
  if (!clean.length)
    throw badRequest('Pick at least one language to learn, other than your home language');
  return clean;
}

/** Home and the languages they learn, as they are kept, so two lists compare as text. */
const languagesKey = (home: string, learning: Learning[]) =>
  JSON.stringify({ home, learning: learning.map((l) => ({ code: l.code, level: l.level })) });

/**
 * Home plus the list they learn, saved together. With `was` (the list the
 * screen showed, or the newer one a Keep mine names), a list changed since,
 * in another tab, is not written over: nothing is saved and the refusal
 * carries the list as it is now, so a language added elsewhere is never
 * dropped unseen (code-quality 23). Onboarding, the first list, sends none.
 */
export async function saveLanguages(
  userId: string,
  home: string,
  learning: Learning[],
  was?: { home: string; learning: Learning[] },
) {
  const clean = checkLanguages(home, learning);
  await db.transaction(async (tx) => {
    const [me] = await tx
      .select({ home: users.homeLanguage })
      .from(users)
      .where(eq(users.id, userId))
      .for('update');
    if (was && me) {
      const rows = await tx
        .select({ code: userLanguages.code, level: userLanguages.level })
        .from(userLanguages)
        .where(eq(userLanguages.userId, userId))
        .orderBy(asc(userLanguages.position));
      const now = rows.filter((r) => isLanguage(r.code));
      const newer = languagesKey(me.home, now);
      if (newer !== languagesKey(was.home, was.learning)) throw new ChangedSince(newer);
    }
    await tx.update(users).set({ homeLanguage: home }).where(eq(users.id, userId));
    await tx.delete(userLanguages).where(eq(userLanguages.userId, userId));
    await tx
      .insert(userLanguages)
      .values(clean.map((l, i) => ({ userId, code: l.code, level: l.level, position: i })));
  });
  // As kept, so the screen's next save names exactly this list.
  return { home, learning: clean };
}

export async function saveCallName(userId: string, callName: string) {
  const name = callName.trim().slice(0, 60);
  if (!name) throw badRequest('Tell us what to call you');
  await db.update(users).set({ callName: name }).where(eq(users.id, userId));
}

/**
 * Their note, replacing `was`: what the page showed them, or the newer note a
 * Keep mine names. If the note says something else now (their friend rewrote
 * it after a conversation, or another tab saved), nothing is written and the
 * refusal carries what it says now, so neither version is lost unseen
 * (code-quality 23). One statement, so nothing slips in between.
 */
export async function saveMemory(userId: string, memory: string, was: string) {
  const [saved] = await db
    .update(users)
    .set({ memory: memory.slice(0, 20_000), memoryAt: new Date() })
    .where(and(eq(users.id, userId), eq(users.memory, was)))
    .returning({ id: users.id });
  if (saved) return;
  const [now] = await db.select({ memory: users.memory }).from(users).where(eq(users.id, userId));
  throw new ChangedSince(now?.memory ?? '');
}

/**
 * Merges a change into their choices in the database itself, so two writes at
 * once never undo each other (a Settings tap read before auto top-up switched
 * itself off used to switch it back on). A key set to undefined is removed.
 */
export async function savePrefs(userId: string, patch: Prefs) {
  const entries = Object.entries(patch);
  let prefs: SQL = sql`${users.prefs}`;
  for (const [key, value] of entries)
    if (value === undefined) prefs = sql`(${prefs} - ${key}::text)`;
  const set = Object.fromEntries(entries.filter(([, value]) => value !== undefined));
  await db
    .update(users)
    .set({ prefs: sql`${prefs} || ${JSON.stringify(set)}::jsonb` })
    .where(eq(users.id, userId));
}

/** The end of onboarding: their zone, and what they said about themselves if there's no note yet. */
export async function finishedOnboarding(
  user: { id: string; memory: string },
  timeZone: string,
  about: string,
) {
  await db
    .update(users)
    .set({
      timeZone: isValidTimeZone(timeZone) ? timeZone : 'UTC',
      onboardedAt: new Date(),
      ...(about && !user.memory
        ? { memory: `In their own words: ${about.slice(0, 2000)}`, memoryAt: new Date() }
        : {}),
    })
    .where(eq(users.id, user.id));
}
