import { createServer, type Server, type Socket } from 'node:net';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { DrizzleQueryError } from 'drizzle-orm';
import { PgDatabase } from 'drizzle-orm/pg-core';
import postgres from 'postgres';
import { SERVER_DOWN } from '@/lib/result';
import { CLIENT_OPTIONS, DOWN_FOR_MS, DOWN_JUST_NOW, unreached } from '@/lib/db/unreached';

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

  // A transaction opens with the driver's own begin, outside drizzle's error.
  const beginning = (thrown: unknown) =>
    Object.create(PgDatabase.prototype, {
      session: {
        value: {
          transaction: async () => {
            throw thrown;
          },
        },
      },
    }) as PgDatabase<never>;

  it('a transaction that could not begin is the server down', async () => {
    const refused = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    await expect(beginning(refused).transaction(async () => 1)).rejects.toMatchObject({
      digest: SERVER_DOWN,
    });
  });

  it("a transaction's own refusal keeps its words", async () => {
    const own = new Error('That claim is already paid.');
    await expect(beginning(own).transaction(async () => 1)).rejects.toBe(own);
    expect((own as { digest?: string }).digest).toBeUndefined();
  });
});

// Local sockets only, nothing past this machine: a port nobody listens on
// stands for a database that never answers (both close without connecting),
// and a server that hears each sign-in and says it is starting up for one
// that is there.
describe('a connect that never reached the database', () => {
  const servers: Server[] = [];
  const listening = (onConnect: (s: Socket) => void = () => {}) =>
    new Promise<number>((resolve) => {
      const s = createServer(onConnect).listen(0, '127.0.0.1', () =>
        resolve((s.address() as { port: number }).port),
      );
      servers.push(s);
    });
  const nobody = async () => {
    const port = await listening();
    await new Promise((r) => servers.pop()!.close(r));
    return port;
  };
  // Postgres's own refusal of a sign-in: "the database system is starting up".
  const fields = Buffer.from('SFATAL\0C57P03\0Mthe database system is starting up\0\0');
  const startingUp = Buffer.concat([Buffer.from('E'), Buffer.alloc(4), fields]);
  startingUp.writeInt32BE(4 + fields.length, 1);
  const client = (port: number) =>
    postgres(`postgres://walk:dead@127.0.0.1:${port}/none`, { ...CLIENT_OPTIONS, max: 1 });
  const codes = async (sql: ReturnType<typeof client>, n: number) =>
    (await Promise.allSettled(Array.from({ length: n }, () => sql`select 1`))).map((r) => {
      expect(r.status).toBe('rejected');
      const e = (r as PromiseRejectedResult).reason;
      expect(unreached(e)).toBe(true);
      return (e as { code: string }).code;
    });

  afterAll(() => {
    vi.useRealTimers();
    for (const s of servers) s.close();
  });

  it('fails the queries queued behind it at once, as the server down', async () => {
    const sql = client(await nobody());
    const [first, ...rest] = await codes(sql, 4);
    expect(first).not.toBe(DOWN_JUST_NOW);
    expect(rest).toEqual([DOWN_JUST_NOW, DOWN_JUST_NOW, DOWN_JUST_NOW]);
    await sql.end();
  });

  it('tries again after a few seconds, so a database that has come back is found', async () => {
    const port = await listening((s) => s.once('data', () => s.end(startingUp)));
    const sql = client(port);
    expect(await codes(sql, 1)).toEqual([DOWN_JUST_NOW]);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + DOWN_FOR_MS + 1);
    // It is reached now, so its own refusal comes back, and reaching it
    // means the next query tries again too.
    expect(await codes(sql, 2)).toEqual(['57P03', '57P03']);
    await sql.end();
  });

  it("Neon's spent compute hours are the server down", () => {
    expect((failed({ code: '53000' }) as { digest?: string }).digest).toBe(SERVER_DOWN);
  });
});
