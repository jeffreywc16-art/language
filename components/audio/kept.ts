'use client';

// Clips that didn't make it (the transcriber or the partner failed) are kept
// in the phone's IndexedDB so what they said is never lost; "try again" sends
// the same clip. A kept clip is deleted when its turn succeeds, when he
// discards it, or after two weeks (macro-tracker's kept reads).

const DB = 'blethery';
const STORE = 'kept';
const MAX_AGE = 14 * 24 * 3600_000;

export type Kept = { id: string; conversationId: string; wav: Blob; at: number };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function keep(k: Kept) {
  try {
    await tx('readwrite', (s) => s.put(k));
  } catch {
    // Private mode or storage full: the retry still works from memory.
  }
}

export async function forget(id: string) {
  try {
    await tx('readwrite', (s) => s.delete(id));
  } catch {}
}

export async function keptFor(conversationId: string): Promise<Kept[]> {
  try {
    const all = (await tx('readonly', (s) => s.getAll())) as Kept[];
    const fresh = all.filter((k) => Date.now() - k.at < MAX_AGE);
    for (const k of all) if (!fresh.includes(k)) void forget(k.id);
    return fresh.filter((k) => k.conversationId === conversationId);
  } catch {
    return [];
  }
}
