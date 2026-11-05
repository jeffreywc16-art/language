import { afterEach, describe, expect, it, vi } from 'vitest';
import { caught, fail, ok, REASON, settled, SERVER_DOWN } from '@/lib/result';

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

  it('a server whose database could not be reached says the server is down', async () => {
    const down = Object.assign(new Error('An unexpected response'), { digest: SERVER_DOWN });
    expect(await settled(Promise.reject(down))).toEqual(fail(REASON.serverDown));
  });

  it('a server that threw for its own reason did not save, and is not down', async () => {
    expect(await settled(Promise.reject(new Error('An unexpected response')))).toEqual(
      fail(REASON.notSaved),
    );
  });

  it('a write whose database could not be reached says so, not its own reason', () => {
    const down = Object.assign(new Error('connect ECONNREFUSED'), { digest: SERVER_DOWN });
    expect(caught(down)).toEqual(fail(REASON.serverDown));
  });

  it('no answer in time says it may have gone through', async () => {
    vi.useFakeTimers();
    const waiting = settled(new Promise(() => {}), 1000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await waiting).toEqual(fail(REASON.noAnswer));
  });
});
