'use client';

// Whether the person has moved inside the app since it opened, kept in one
// place (one-way-kit), so the way back can step back to where they came from
// rather than jump to a fixed parent. BackLink reads it; nothing else listens
// to history.

let moved = false;

/** Called by NavMemory on every move after the first screen. */
export function noteMove() {
  moved = true;
}

export function hasMoved(): boolean {
  return moved;
}
