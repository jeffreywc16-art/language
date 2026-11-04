import { dayStart } from '@/lib/day';

// When a card comes back on a later day (pure, tested). The sitting
// (lib/sitting.ts) handles repeats within a day; this spaces the days. A card
// finished without a miss climbs and waits longer; one he missed along the way
// starts again from tomorrow (successive relearning: relearn it each day until
// it holds). Days are the person's calendar days: a card missed at 9 pm is
// back the next morning (it was 24-hour blocks, so not until 9 pm).

const WAIT_DAYS = [1, 3, 7, 16, 35, 80];

export function nextReview(
  step: number,
  clean: boolean,
  timeZone: string,
  now = new Date(),
): { step: number; dueAt: Date } {
  if (!clean) return { step: 0, dueAt: dayStart(now, timeZone, 1) };
  const next = Math.min(step + 1, WAIT_DAYS.length);
  return { step: next, dueAt: dayStart(now, timeZone, WAIT_DAYS[next - 1]) };
}
