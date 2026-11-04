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
    // Their next morning, not 24 hours on: 4 am on Oct 14 in Chicago.
    expect(c.dueAt.toISOString()).toBe('2026-10-14T09:00:00.000Z');
  });

  it('counts a card done just after midnight as the day before', () => {
    const late = new Date('2026-10-14T05:30:00Z'); // 00:30 on Oct 14 in Chicago
    expect(nextReview(0, false, zone, late).dueAt.toISOString()).toBe('2026-10-14T09:00:00.000Z');
  });
});
