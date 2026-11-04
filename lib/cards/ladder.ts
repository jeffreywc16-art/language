import { dayStart } from '@/lib/day';

const DAY_STARTS_HOUR = 4;

// When a card comes back on a later day (pure, tested). The sitting
// (lib/sitting.ts) handles repeats within a day; this spaces the days. A card
// finished without a miss climbs and waits longer; one he missed along the way
// starts again from tomorrow (successive relearning: relearn it each day until
// it holds). Days are the person's own, starting at 4 am the way Anki counts
// them: a card missed at 9 pm is back the next morning (it was 24-hour
// blocks, so not until 9 pm), and one done just before midnight doesn't come
// back minutes later.

const WAIT_DAYS = [1, 3, 7, 16, 35, 80];

export function nextReview(
  step: number,
  clean: boolean,
  timeZone: string,
  now = new Date(),
): { step: number; dueAt: Date } {
  const later = (days: number) => dayStart(now, timeZone, days, DAY_STARTS_HOUR);
  if (!clean) return { step: 0, dueAt: later(1) };
  const next = Math.min(step + 1, WAIT_DAYS.length);
  return { step: next, dueAt: later(WAIT_DAYS[next - 1]) };
}
