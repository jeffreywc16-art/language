import { afterEach, describe, expect, it, vi } from 'vitest';
import { fail, ok, REASON, settled } from '@/lib/result';

// A failed save says which failure it was: the owner's connection, the
// server, or no answer yet (when it may still have saved). Saying the wrong
// one sends him to fix the wrong thing, or to save twice.
describe('settled', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('passes an answer through', async () => {
    expect(await settled(Promise.resolve(ok(1)))).toEqual(ok(1));
    expect(await settled(Promise.resolve(fail('No.')))).toEqual(fail('No.'));
  });

  it('a dropped connection is offline', async () => {
    expect(await settled(Promise.reject(new TypeError('Failed to fetch')))).toEqual(
      fail(REASON.offline),
    );
  });

  it('a server that threw is the server, not the connection', async () => {
    expect(await settled(Promise.reject(new Error('An unexpected response')))).toEqual(
      fail(REASON.serverDown),
    );
  });

  it('no answer in time says it may have gone through', async () => {
    vi.useFakeTimers();
    const waiting = settled(new Promise(() => {}), 1000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await waiting).toEqual(fail(REASON.noAnswer));
  });
});
