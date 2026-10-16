import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { userLanguages, users } from '@/lib/db/schema';
import { isLanguage } from '@/lib/languages';
import { badRequest } from '@/lib/http';
import type { Prefs } from '@/lib/ai/prefs';
import type { Learning } from '@/lib/people/learning';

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

export async function saveLanguages(userId: string, home: string, learning: Learning[]) {
  const clean = checkLanguages(home, learning);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ homeLanguage: home }).where(eq(users.id, userId));
    await tx.delete(userLanguages).where(eq(userLanguages.userId, userId));
    await tx
      .insert(userLanguages)
      .values(clean.map((l, i) => ({ userId, code: l.code, level: l.level, position: i })));
  });
}

export async function saveCallName(userId: string, callName: string) {
  const name = callName.trim().slice(0, 60);
  if (!name) throw badRequest('Tell us what to call you');
  await db.update(users).set({ callName: name }).where(eq(users.id, userId));
}

export async function saveMemory(userId: string, memory: string) {
  await db
    .update(users)
    .set({ memory: memory.slice(0, 20_000), memoryAt: new Date() })
    .where(eq(users.id, userId));
}

export async function savePrefs(userId: string, current: Prefs, patch: Prefs) {
  await db
    .update(users)
    .set({ prefs: { ...current, ...patch } })
    .where(eq(users.id, userId));
}

export function validTimeZone(tz: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}
