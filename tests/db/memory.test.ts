import { afterAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { ChangedSince } from '@/lib/http';
import { saveMemory } from '@/lib/people/profile';
import { cleanUp, person } from './people';

// The note their friend rewrites after each conversation: a save replaces
// only the note it names, so neither version is lost unseen.

const noteOf = async (id: string) =>
  (await db.select({ m: users.memory }).from(users).where(eq(users.id, id)))[0].m;

describe('saving the memory note', async () => {
  afterAll(cleanUp);

  it('refuses over a newer note, and Keep mine replaces only the one it names', async () => {
    const p = await person({ memory: 'shown' });
    // Their friend rewrote it after a conversation, while the page was open.
    await db.update(users).set({ memory: 'rewritten' }).where(eq(users.id, p.id));

    const refused = await saveMemory(p.id, 'mine', 'shown').catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(ChangedSince);
    expect((refused as ChangedSince).newer).toBe('rewritten');
    expect(await noteOf(p.id)).toBe('rewritten');

    // A third change lands before Keep mine: refused again, naming it.
    await db.update(users).set({ memory: 'third' }).where(eq(users.id, p.id));
    const again = await saveMemory(p.id, 'mine', 'rewritten').catch((e: unknown) => e);
    expect((again as ChangedSince).newer).toBe('third');

    await saveMemory(p.id, 'mine', 'third');
    expect(await noteOf(p.id)).toBe('mine');
  });
});
