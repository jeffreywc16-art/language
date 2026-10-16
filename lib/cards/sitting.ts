// The order cards come up in one sitting (pure, tested). From the research
// Jack asked for (2026-10-13):
// - Recall beats re-hearing: once he can say it, saying it again from memory
//   is what makes it stick (Karpicke & Roediger 2008).
// - Repeats spread apart beat repeats in a row, even inside one sitting, and
//   a harder (more spaced) successful recall is worth more (Kornell 2009; Pyc &
//   Rawson 2009). So a card comes back after a few others, a little later
//   each time he gets it, sooner when he misses.
// - New items: several successful recalls in the first sitting (Nakata 2017
//   found 5-7 beat 1-3, with diminishing returns); old items: one, on each
//   later day (successive relearning, Rawson & Dunlosky).
// - Only a few new cards are in play at once, so the gaps stay short enough
//   to succeed.

export const NEW_NEEDS = 3;
export const REVIEW_NEEDS = 1;
export const ACTIVE_NEW = 4;
const MISS_GAP = 2;

export type Entry = {
  id: string;
  isNew: boolean;
  need: number;
  got: number;
  missed: boolean;
  /** The turn from which it may come up again. */
  readyAt: number;
  started: boolean;
  /** An answer whose check hadn't come back when the card moved on. */
  pendingTurn: number | null;
};

export type Sitting = { entries: Entry[]; turn: number };

export function startSitting(cards: { id: string; isNew: boolean }[]): Sitting {
  return {
    turn: 0,
    entries: cards.map((c) => ({
      id: c.id,
      isNew: c.isNew,
      need: c.isNew ? NEW_NEEDS : REVIEW_NEEDS,
      got: 0,
      missed: false,
      readyAt: 0,
      started: !c.isNew,
      pendingTurn: null,
    })),
  };
}

const open = (e: Entry) => e.got < e.need;

/** The next card to ask, or null when every card has been said enough times. */
export function nextCard(s: Sitting): string | null {
  const live = s.entries.filter((e) => open(e) && e.started);
  const activeNew = live.filter((e) => e.isNew).length;
  // Bring in a new card when few are in play and nothing in play is ready.
  const ready = live.filter((e) => e.readyAt <= s.turn);
  if (!ready.length || activeNew < ACTIVE_NEW) {
    const fresh = s.entries.find((e) => !e.started && open(e));
    if (fresh && activeNew < ACTIVE_NEW) {
      fresh.started = true;
      return fresh.id;
    }
  }
  const pool = ready.length ? ready : live;
  if (!pool.length) return null;
  return pool.reduce((a, b) => (b.readyAt < a.readyAt ? b : a)).id;
}

/**
 * Records one answer; returns whether the card is finished for this sitting.
 * `null` means the check didn't come back in time: the card returns soon, and
 * nothing is counted either way.
 */
export function recordAnswer(s: Sitting, id: string, ok: boolean | null): boolean {
  const e = s.entries.find((x) => x.id === id);
  s.turn++;
  if (!e) return false;
  if (ok === null) {
    e.readyAt = s.turn + MISS_GAP;
    e.pendingTurn = s.turn;
  } else if (ok) {
    e.got++;
    // Each success waits a little longer than the last: 3, 5, 7 cards later.
    e.readyAt = s.turn + 1 + 2 * e.got;
  } else {
    e.missed = true;
    e.readyAt = s.turn + MISS_GAP;
  }
  return !open(e);
}

/**
 * A check that came back after its card moved on: credits the card it belongs
 * to (never the one on screen). Returns whether that finished the card.
 */
export function settleAnswer(s: Sitting, id: string, ok: boolean): boolean {
  const e = s.entries.find((x) => x.id === id);
  if (!e || e.pendingTurn === null) return false;
  const at = e.pendingTurn;
  e.pendingTurn = null;
  if (ok) {
    e.got++;
    e.readyAt = Math.max(e.readyAt, at + 1 + 2 * e.got);
  } else e.missed = true;
  return !open(e);
}

/** Answers he has said correctly, and answers still to go, for the counter. */
export function progress(s: Sitting): { done: number; total: number } {
  const total = s.entries.reduce((n, e) => n + e.need, 0);
  const done = s.entries.reduce((n, e) => n + Math.min(e.got, e.need), 0);
  return { done, total };
}
