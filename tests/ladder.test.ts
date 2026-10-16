import { describe, expect, it } from 'vitest';
import { nextReview } from '@/lib/cards/ladder';

describe('nextReview', () => {
  const now = new Date('2026-10-13T12:00:00Z');
  const days = (d: Date) => (d.getTime() - now.getTime()) / 86_400_000;

  it('waits longer after each clean sitting, and restarts from tomorrow after a miss', () => {
    const a = nextReview(0, true, now);
    const b = nextReview(a.step, true, now);
    expect(days(b.dueAt)).toBeGreaterThan(days(a.dueAt));
    const c = nextReview(b.step, false, now);
    expect(c.step).toBe(0);
    expect(days(c.dueAt)).toBe(1);
  });
});
