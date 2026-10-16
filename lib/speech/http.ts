import 'server-only';

// Small helpers shared by the direct (non-gateway) speech providers.

export function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

export async function ok(res: Response, what: string): Promise<Response> {
  if (!res.ok) throw new Error(`${what} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const DEADLINE_MS = 90_000;

/** Polls until `check` returns a value, or gives up at the deadline. */
export async function poll<T>(check: () => Promise<T | undefined>, every = 500): Promise<T> {
  const until = Date.now() + DEADLINE_MS;
  while (Date.now() < until) {
    const v = await check();
    if (v !== undefined) return v;
    await sleep(every);
  }
  throw new Error('timed out');
}

export const audioBlob = (audio: Uint8Array, mime: string) =>
  new Blob([Buffer.from(audio)], { type: mime });
