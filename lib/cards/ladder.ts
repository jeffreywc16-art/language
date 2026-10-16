// When a card comes back on a later day (pure, tested). The sitting
// (lib/sitting.ts) handles repeats within a day; this spaces the days. A card
// finished without a miss climbs and waits longer; one he missed along the way
// starts again from tomorrow (successive relearning: relearn it each day until
// it holds).

const WAIT_DAYS = [1, 3, 7, 16, 35, 80];
const DAY = 24 * 60 * 60_000;

export function nextReview(
  step: number,
  clean: boolean,
  now = new Date(),
): { step: number; dueAt: Date } {
  if (!clean) return { step: 0, dueAt: new Date(now.getTime() + DAY) };
  const next = Math.min(step + 1, WAIT_DAYS.length);
  return { step: next, dueAt: new Date(now.getTime() + WAIT_DAYS[next - 1] * DAY) };
}
