import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { savePrefs } from '@/lib/people/profile';
import { cleanUp, person } from './people';

// Choices merge in the database, so two writes at once never undo each other.
describe('savePrefs', async () => {
  const p = await person({ prefs: { autoTopUp: true, thinkingMs: 4000 } });
  afterAll(cleanUp);
  const prefsOf = async () =>
    (await db.select({ prefs: users.prefs }).from(users).where(eq(users.id, p.id)))[0].prefs;

  it('keeps what another write changed, and removes a key set to undefined', async () => {
    await savePrefs(p.id, { autoTopUp: false, autoTopUpStopped: 'Your card needed attention' });
    // A Settings tap whose page was read before auto top-up switched itself off.
    await savePrefs(p.id, { thinkingMs: 8000 });
    expect(await prefsOf()).toEqual({
      autoTopUp: false,
      autoTopUpStopped: 'Your card needed attention',
      thinkingMs: 8000,
    });
    await savePrefs(p.id, { autoTopUp: true, autoTopUpStopped: undefined });
    expect(await prefsOf()).toEqual({ autoTopUp: true, thinkingMs: 8000 });
  });
});
