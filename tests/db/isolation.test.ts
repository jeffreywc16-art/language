import { afterAll, describe, expect, it } from 'vitest';
import { HttpError } from '@/lib/http';
import { conversationOf } from '@/lib/talk/conversations';
import { cardOf, removeCard, review } from '@/lib/cards/deck';
import { recordingOf } from '@/lib/people/recordings';
import { cleanUp, person, talkFor } from './people';

// Two people: nothing of one can be reached with the other's ids.

const notFound = async (p: Promise<unknown>) => {
  await expect(p).rejects.toBeInstanceOf(HttpError);
  await expect(p).rejects.toMatchObject({ status: 404 });
};

describe('one person cannot reach another’s things', async () => {
  const a = await person();
  const b = await person();
  const bs = await talkFor(b.id);
  afterAll(cleanUp);

  it('conversations', async () => {
    await notFound(conversationOf(a.id, bs.conversation.id));
    expect((await conversationOf(b.id, bs.conversation.id)).id).toBe(bs.conversation.id);
  });

  it('cards, reviewing and removing them', async () => {
    await notFound(cardOf(a.id, bs.card.id));
    await notFound(review({ id: a.id, timeZone: 'UTC' }, bs.card.id, true, 0));
    await notFound(removeCard(a.id, bs.card.id));
    expect((await cardOf(b.id, bs.card.id)).removedAt).toBeNull();
  });

  it('recordings', async () => {
    await notFound(recordingOf(a.id, 'turns', bs.turn.id));
    expect(await recordingOf(b.id, 'turns', bs.turn.id)).toBe(`${b.id}/turns/x.wav`);
    await notFound(recordingOf(b.id, 'clips', bs.turn.id));
  });
});
