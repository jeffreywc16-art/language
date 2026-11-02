// Which conversations the memory cron still has to watch, worked out without
// the database. Neon suspends its compute after five idle minutes and bills
// the hours it is awake; a cron that queried every ten minutes kept it awake
// around the clock (Nov 2026: on pace for the free plan's whole month, back
// when Blethery shared a Neon project with Macro and Luminate). So each new
// conversation leaves a marker naming it and the moment it will have ended,
// and the cron opens the database only when a marker is due.

export const DUE_PREFIX = 'memory-due/';

const MARKER = /^memory-due\/([0-9a-f-]{36})\.(\d+)$/;

export type Marker = { pathname: string; conversationId: string; dueAt: number };

export const markerPath = (conversationId: string, dueAt: number) =>
  `${DUE_PREFIX}${conversationId}.${dueAt}`;

export function parseMarker(pathname: string): Marker | null {
  const m = MARKER.exec(pathname);
  return m ? { pathname, conversationId: m[1], dueAt: Number(m[2]) } : null;
}

/**
 * When a watched conversation is next due, or null to stop watching it: it is
 * gone, already folded, or over and still unfolded (the fold was skipped, and
 * the daily sweep retries it rather than this cron every ten minutes).
 */
export function nextDue(
  c: { lastTurnAt: Date; memorizedAt: Date | null } | undefined,
  now: number,
  resumeMs: number,
): number | null {
  if (!c) return null;
  if (c.memorizedAt && c.memorizedAt >= c.lastTurnAt) return null;
  const endsAt = c.lastTurnAt.getTime() + resumeMs;
  return endsAt > now ? endsAt : null;
}
