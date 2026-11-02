import { describe, expect, it } from 'vitest';
import { markerPath, nextDue, parseMarker } from '@/lib/memory/due';

const HALF_HOUR = 30 * 60_000;
const id = '0b7c2c1e-4a8f-4d55-9d8e-1f2a3b4c5d6e';

describe('memory markers', () => {
  it('round-trips a marker and ignores anything else', () => {
    expect(parseMarker(markerPath(id, 1234))).toEqual({
      pathname: markerPath(id, 1234),
      conversationId: id,
      dueAt: 1234,
    });
    expect(parseMarker(`${id}/turns/x.wav`)).toBeNull();
  });

  it('keeps watching only an unfolded conversation that is still going', () => {
    const now = Date.parse('2026-11-02T12:00:00Z');
    const lastTurnAt = new Date(now - 10 * 60_000);
    expect(nextDue({ lastTurnAt, memorizedAt: null }, now, HALF_HOUR)).toBe(
      lastTurnAt.getTime() + HALF_HOUR,
    );
    expect(nextDue({ lastTurnAt, memorizedAt: new Date(now) }, now, HALF_HOUR)).toBeNull();
    expect(
      nextDue({ lastTurnAt: new Date(now - HALF_HOUR), memorizedAt: null }, now, HALF_HOUR),
    ).toBeNull();
    expect(nextDue(undefined, now, HALF_HOUR)).toBeNull();
  });
});
