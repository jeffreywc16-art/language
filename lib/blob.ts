import 'server-only';
import { getBytes, listKeys, putBytes, remove } from '@/lib/r2';

// The one private store (lib/r2.ts): people's recorded voices. Only the server
// reads it; the browser gets a recording through a wrapped route that first
// loads the owning row with the person's id. Paths start with that id, and the
// rows keep the path, so the move from Vercel Blob kept every path as it was.

export const recordingPath = (userId: string, kind: 'turns' | 'attempts' | 'clips', id: string) =>
  `${userId}/${kind}/${id}.wav`;

export async function readBlob(path: string): Promise<Uint8Array> {
  const bytes = await getBytes(path);
  if (!bytes) throw new Error('Could not read the stored file');
  return new Uint8Array(bytes);
}

export async function writeBlob(path: string, bytes: Uint8Array, contentType: string) {
  await putBytes(path, bytes, contentType);
  return path;
}

/** Deletes everything under a person's prefix (account deletion). */
export async function deleteAllOf(userId: string) {
  const keys = await listKeys(`${userId}/`);
  // A few at a time: R2's bulk delete wants an MD5 header, and this runs once per account.
  for (let i = 0; i < keys.length; i += 10) await Promise.all(keys.slice(i, i + 10).map(remove));
}
