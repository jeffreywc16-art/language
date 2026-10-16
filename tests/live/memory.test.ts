import { expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { conversations, users } from '@/lib/db/schema';
import { peopleWithPending, remember } from '@/lib/memory/writer';

// The memory writer against blethery_test: the premium test person's
// conversations are aged past the half hour, then folded into their note.
it('folds ended conversations into the note, once', async () => {
  const [u] = await db.select().from(users).where(eq(users.email, 'e2e-premium@example.com'));
  await db.update(users).set({ memory: '', memoryAt: null }).where(eq(users.id, u.id));
  await db
    .update(conversations)
    .set({ lastTurnAt: sql`now() - interval '2 hours'`, memorizedAt: null })
    .where(eq(conversations.userId, u.id));
  expect(await peopleWithPending()).toContain(u.id);
  await remember(u.id);
  const [after] = await db.select().from(users).where(eq(users.id, u.id));
  console.log(after.memory);
  expect(after.memory.length).toBeGreaterThan(20);
  expect(await peopleWithPending()).not.toContain(u.id);
}, 120_000);
