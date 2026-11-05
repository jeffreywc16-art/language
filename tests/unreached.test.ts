import { describe, expect, it } from 'vitest';
import { DrizzleQueryError } from 'drizzle-orm';
import { SERVER_DOWN } from '@/lib/result';
import '@/lib/db/unreached';

// A page whose database could not be reached says the server didn't answer;
// any other failure keeps its own words. The signal rides on a property of
// drizzle's own error, so a drizzle upgrade could quietly break it: this
// test is what notices.
const failed = (cause: unknown) => new DrizzleQueryError('select 1', [], cause as Error);

describe('a database that could not be reached', () => {
  it('a refused connection is the server down', () => {
    expect((failed({ code: 'ECONNREFUSED' }) as { digest?: string }).digest).toBe(SERVER_DOWN);
  });

  it('a timed-out connection, wrapped, is the server down', () => {
    const err = failed({ cause: { code: 'CONNECT_TIMEOUT' } });
    expect((err as { digest?: string }).digest).toBe(SERVER_DOWN);
  });

  it('a missing table is a bug, not the server', () => {
    expect((failed({ code: '42P01' }) as { digest?: string }).digest).toBeUndefined();
  });

  it("Next's own digest still sticks", () => {
    const err = failed({ code: '42P01' }) as { digest?: string };
    err.digest = '12345';
    expect(err.digest).toBe('12345');
  });
});
