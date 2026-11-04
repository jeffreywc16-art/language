import { describe, expect, it } from 'vitest';
import { nextReview } from '@/lib/cards/ladder';

describe('nextReview', () => {
  const zone = 'America/Chicago';
  const now = new Date('2026-10-14T02:00:00Z'); // 9 pm on Oct 13 in Chicago

  it('waits longer after each clean sitting, and restarts from tomorrow after a miss', () => {
    const a = nextReview(0, true, zone, now);
    const b = nextReview(a.step, true, zone, now);
    expect(b.dueAt.getTime()).toBeGreaterThan(a.dueAt.getTime());
    const c = nextReview(b.step, false, zone, now);
    expect(c.step).toBe(0);
    // Their next morning, not 24 hours on: midnight starting Oct 14 in Chicago.
    expect(c.dueAt.toISOString()).toBe('2026-10-14T05:00:00.000Z');
  });
});
