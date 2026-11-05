import { afterAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { cards, users } from '@/lib/db/schema';
import { ChangedSince } from '@/lib/http';
import { review } from '@/lib/cards/deck';
import { learningOf } from '@/lib/people/learning';
import { saveLanguages, saveMemory } from '@/lib/people/profile';
import { cleanUp, person, talkFor } from './people';

// Saves that must not be lost or doubled: one made over a newer version is
// refused, naming it; one sent again moves nothing.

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

describe('saving languages', async () => {
  afterAll(cleanUp);

  it('refuses a list changed in another tab, so a language added there is not dropped', async () => {
    const p = await person({ homeLanguage: 'en' });
    const shown = { home: 'en', learning: [{ code: 'fr', level: '' }] };
    await saveLanguages(p.id, 'en', shown.learning);
    // Another tab adds Spanish.
    const added = await saveLanguages(
      p.id,
      'en',
      [...shown.learning, { code: 'es', level: '' }],
      shown,
    );

    const refused = await saveLanguages(p.id, 'en', [{ code: 'fr', level: 'ok' }], shown).catch(
      (e: unknown) => e,
    );
    expect(refused).toBeInstanceOf(ChangedSince);
    expect((await learningOf(p.id)).map((l) => l.code)).toEqual(['fr', 'es']);

    // Keep mine names the newer list and goes through.
    await saveLanguages(p.id, 'en', [{ code: 'fr', level: 'ok' }], added);
    expect((await learningOf(p.id)).map((l) => l.code)).toEqual(['fr']);
  });
});

describe('a card review', async () => {
  afterAll(cleanUp);

  it('sent again (a retry after no answer), it moves the card up the ladder once', async () => {
    const p = await person();
    const { card } = await talkFor(p.id);
    const me = { id: p.id, timeZone: 'UTC' };
    await review(me, card.id, true, card.step);
    await review(me, card.id, true, card.step);
    const [after] = await db.select({ step: cards.step }).from(cards).where(eq(cards.id, card.id));
    expect(after.step).toBe(card.step + 1);
  });
});
