import { describe, expect, it } from 'vitest';
import { NEW_NEEDS, nextCard, recordAnswer, settleAnswer, startSitting } from '@/lib/cards/sitting';

describe('sitting', () => {
  it('asks a new card several times, never twice in a row while others are waiting', () => {
    const s = startSitting(['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, isNew: true })));
    const asked: string[] = [];
    for (let i = 0; i < 60; i++) {
      const id = nextCard(s);
      if (!id) break;
      asked.push(id);
      recordAnswer(s, id, true);
    }
    expect(asked.filter((x) => x === 'a').length).toBe(NEW_NEEDS);
    expect(nextCard(s)).toBeNull();
    const repeats = asked.filter((x, i) => i > 0 && x === asked[i - 1]).length;
    expect(repeats).toBeLessThanOrEqual(1);
  });

  it('brings a missed card back sooner than one he got', () => {
    const s = startSitting([
      { id: 'x', isNew: false },
      { id: 'y', isNew: false },
    ]);
    recordAnswer(s, 'x', false);
    const miss = s.entries.find((e) => e.id === 'x')!.readyAt;
    recordAnswer(s, 'y', false);
    recordAnswer(s, 'y', true);
    expect(s.entries.find((e) => e.id === 'y')!.got).toBe(1);
    expect(miss).toBeLessThan(s.turn + 3);
  });
});

describe('a late check', () => {
  it('credits the card it belongs to, not the next one', () => {
    const s = startSitting([
      { id: 'x', isNew: false },
      { id: 'y', isNew: false },
    ]);
    recordAnswer(s, 'x', null);
    expect(settleAnswer(s, 'x', true)).toBe(true);
    expect(s.entries.find((e) => e.id === 'y')!.got).toBe(0);
  });
});
