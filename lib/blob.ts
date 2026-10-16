import 'server-only';
import { del, get, list, put } from '@vercel/blob';

// The one private Blob store: people's recorded voices. Only the server reads
// it; the browser gets a recording through a wrapped route that first loads
// the owning row with the person's id. Paths start with that id.

export const recordingPath = (userId: string, kind: 'turns' | 'attempts' | 'clips', id: string) =>
  `${userId}/${kind}/${id}.wav`;

export async function readBlob(path: string): Promise<Uint8Array> {
  const r = await get(path, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) throw new Error('Could not read the stored file');
  return new Uint8Array(await new Response(r.stream).arrayBuffer());
}

export async function writeBlob(path: string, bytes: Uint8Array, contentType: string) {
  await put(path, Buffer.from(bytes), { access: 'private', contentType, addRandomSuffix: false });
  return path;
}

/** Deletes everything under a person's prefix (account deletion). */
export async function deleteAllOf(userId: string) {
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: `${userId}/`, cursor, limit: 1000 });
    if (page.blobs.length) await del(page.blobs.map((b) => b.url));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
}
