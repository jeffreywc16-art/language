import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { userLanguages } from '@/lib/db/schema';
import { isLanguage, languageOf } from '@/lib/languages';
import type { User } from '@/lib/auth/session';
import type { Person } from '@/lib/talk/partner';

// A person's languages and what the partner knows about them.

export type Learning = { code: string; level: string };

export async function learningOf(userId: string): Promise<Learning[]> {
  const rows = await db
    .select({ code: userLanguages.code, level: userLanguages.level })
    .from(userLanguages)
    .where(eq(userLanguages.userId, userId))
    .orderBy(asc(userLanguages.position));
  return rows.filter((r) => isLanguage(r.code));
}

export function personFor(user: User, learning: Learning[], code: string): Person {
  return {
    callName: user.callName || user.name.split(' ')[0] || '',
    home: languageOf(user.homeLanguage),
    level: learning.find((l) => l.code === code)?.level ?? '',
    memory: user.memory,
  };
}

/** Every language they might use in one breath: home plus what they're learning. */
export const breathOf = (user: User, learning: Learning[]) => [
  user.homeLanguage,
  ...learning.map((l) => l.code),
];
