// Days, zones and clocks, the one way (one-way-kit): what day it is in a
// zone, when that day began, how a day is written. Nothing else in the app
// reads a clock's fields or builds a date format (scripts/check-one-way.mjs).
//
// Whose day: a person's own (users.timeZone, saved from their phone at
// onboarding) for their basic-mode allowance, their cards and the dates they
// read; UTC for what is shared across everyone (the basic budget, the
// free-credit month, /admin's months). Always a named zone, never the
// server's.

/** True when the runtime knows the zone. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The phone's IANA zone. Browser only. */
export function phoneZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

// How far the zone is from UTC at an instant, in milliseconds. Read from
// Intl, so daylight-saving changes need no table.
function zoneOffsetMs(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const f: Record<string, number> = {};
  for (const part of parts) if (part.type !== 'literal') f[part.type] = Number(part.value);
  const asIfUtc = Date.UTC(f.year, f.month - 1, f.day, f.hour % 24, f.minute, f.second);
  return asIfUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** The calendar date in the zone, as YYYY-MM-DD. */
export function localDateString(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

/** The instant a wall-clock time falls on a calendar date in the zone. */
export function localInstant(date: string, hours: number, minutes: number, timeZone: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, hours, minutes, 0);
  // The offset at the guess can sit on the other side of a daylight-saving
  // change from the real moment, so it is read again at the first answer.
  const first = guess - zoneOffsetMs(new Date(guess), timeZone);
  return new Date(guess - zoneOffsetMs(new Date(first), timeZone));
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * When the day `at` falls on began in the zone, `days` later (for "today"
 * queries, and a card's next day). A day starts at midnight unless
 * `startsAt` says another hour. It was the wall-clock time since midnight
 * taken off `at`, an hour off on a daylight-saving day.
 */
export function dayStart(at: Date, timeZone: string, days = 0, startsAt = 0): Date {
  const day = localDateString(new Date(at.getTime() - startsAt * 3_600_000), timeZone);
  return localInstant(addDays(day, days), startsAt, 0, timeZone);
}

/** The first moment of the UTC calendar month `at` falls in, `months` later (negative is earlier). */
export function utcMonthStart(at = new Date(), months = 0): Date {
  return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + months, 1));
}

/** The hour of a moment in UTC, and the minute. */
export function utcClock(at: Date): [number, number] {
  return [at.getUTCHours(), at.getUTCMinutes()];
}

/** "Oct 3" (or "Oct 3, 26" with `year`): the day a moment fell on in the zone. */
export function shortDay(at: Date, timeZone: string, { year = false } = {}): string {
  return at.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(year ? { year: '2-digit' } : {}),
    timeZone,
  });
}

/** Today on the phone's own calendar, as a key for "once a day". Browser only. */
export function phoneToday(): string {
  return new Date().toDateString();
}
