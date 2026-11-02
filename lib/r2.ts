import 'server-only';

import { AwsClient } from 'aws4fetch';

// Cloudflare R2, where Blethery keeps its files (Jack, 2026-11-02: his apps
// keep their files in R2; Vercel Blob before). Copied from Macro's lib/r2.ts,
// itself from Balance's, plus the listing and deleting Blethery needs. Every
// request is signed; the bucket has no public path.

function config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return {
    client: new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' }),
    base: `https://${accountId}.r2.cloudflarestorage.com/${bucket}`,
  };
}

function need() {
  const c = config();
  if (!c) throw new Error('File storage (R2) is not configured on this deployment.');
  return c;
}

function objectUrl(base: string, key: string): string {
  return `${base}/${key.split('/').map(encodeURIComponent).join('/')}`;
}

/** The object's bytes, or null when there is none. */
export async function getBytes(key: string): Promise<Buffer | null> {
  const { client, base } = need();
  const res = await client.fetch(objectUrl(base, key));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`R2 GET ${res.status} for ${key}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function putBytes(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
): Promise<void> {
  const { client, base } = need();
  const bytes = new Uint8Array(body);
  // R2 refuses a chunked upload (411); the signed request must say its length.
  const res = await client.fetch(objectUrl(base, key), {
    method: 'PUT',
    body: bytes,
    headers: { 'content-type': contentType, 'content-length': String(bytes.byteLength) },
  });
  if (!res.ok) throw new Error(`R2 PUT ${res.status} for ${key}`);
}

export async function remove(key: string): Promise<void> {
  const { client, base } = need();
  const res = await client.fetch(objectUrl(base, key), { method: 'DELETE' });
  if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE ${res.status} for ${key}`);
}

/** Every key under a prefix, a page (up to 1000) at a time. */
export async function listKeys(prefix: string): Promise<string[]> {
  const { client, base } = need();
  const keys: string[] = [];
  let token: string | null = null;
  do {
    const url = new URL(base);
    url.searchParams.set('list-type', '2');
    url.searchParams.set('prefix', prefix);
    if (token) url.searchParams.set('continuation-token', token);
    const res = await client.fetch(url);
    if (!res.ok) throw new Error(`R2 LIST ${res.status} for ${prefix}`);
    const page = parseListing(await res.text());
    keys.push(...page.keys);
    token = page.next;
  } while (token);
  return keys;
}

const unescape = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

/** One ListObjectsV2 page: its keys, and the token for the next page if there is one. */
export function parseListing(xml: string): { keys: string[]; next: string | null } {
  const keys = [...xml.matchAll(/<Key>([^<]*)<\/Key>/g)].map((m) => unescape(m[1]));
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const next = /<NextContinuationToken>([^<]*)<\/NextContinuationToken>/.exec(xml)?.[1];
  return { keys, next: truncated && next ? unescape(next) : null };
}
