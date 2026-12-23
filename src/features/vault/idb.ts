import type { Round, Settings } from '../../types';

const DB = 'unrushed';
const VERSION = 1;
export const ROUNDS = 'rounds';
export const MEDIA = 'media';
const SETTINGS = 'settings';

let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(ROUNDS)) {
        const store = d.createObjectStore(ROUNDS, { keyPath: 'id' });
        store.createIndex('ts', 'ts');
      }
      if (!d.objectStoreNames.contains(MEDIA)) d.createObjectStore(MEDIA);
      if (!d.objectStoreNames.contains(SETTINGS)) d.createObjectStore(SETTINGS);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

// Single-store transaction that resolves with the last request's result.
function one<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  return open().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const t = d.transaction(store, mode);
        const req = fn(t.objectStore(store));
        t.oncomplete = () => resolve(req ? (req as IDBRequest).result as T : (undefined as unknown as T));
        t.onerror = () => reject(t.error);
      }),
  );
}

// Run several single-store operations in one readwrite transaction.
function multi(mode: IDBTransactionMode, ops: Array<{ store: string; run: (s: IDBObjectStore) => IDBRequest | void }>): Promise<void> {
  return open().then(
    (d) =>
      new Promise<void>((resolve, reject) => {
        const t = d.transaction(ops.map((o) => o.store), mode);
        ops.forEach((o) => o.run(t.objectStore(o.store)));
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      }),
  );
}

export const idb = {
  saveRound(r: Round) {
    return one<void>(ROUNDS, 'readwrite', (s) => s.put(r));
  },
  saveMedia(id: string, blob: Blob) {
    return one<void>(MEDIA, 'readwrite', (s) => s.put(blob, id));
  },
  getMedia(id: string) {
    return one<Blob | undefined>(MEDIA, 'readonly', (s) => s.get(id));
  },
  listRounds() {
    return one<Round[]>(ROUNDS, 'readonly', (s) => s.getAll());
  },
  deleteRound(id: string) {
    return multi('readwrite', [
      { store: ROUNDS, run: (s) => s.delete(id) },
      { store: MEDIA, run: (s) => s.delete(id) },
    ]);
  },
  clearAll() {
    return multi('readwrite', [
      { store: ROUNDS, run: (s) => s.clear() },
      { store: MEDIA, run: (s) => s.clear() },
    ]);
  },
  getSettings() {
    return one<Partial<Settings> | undefined>(SETTINGS, 'readonly', (s) => s.get('settings'));
  },
  saveSettings(s: Settings) {
    return one<void>(SETTINGS, 'readwrite', (s) => s.put(s, 'settings'));
  },
  importRound(r: Round, media?: Blob) {
    const ops = [{ store: ROUNDS, run: (s: IDBObjectStore) => s.put(r) }];
    if (media) ops.push({ store: MEDIA, run: (s: IDBObjectStore) => s.put(media, r.id) });
    return multi('readwrite', ops);
  },
};

// Rough storage usage estimate.
export async function storageEstimate(): Promise<{ usage: number; quota: number }> {
  const nav = navigator as Navigator & {
    storage?: { estimate(): Promise<{ usage?: number; quota?: number }> };
  };
  if (nav.storage?.estimate) {
    const e = await nav.storage.estimate();
    return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
  }
  return { usage: 0, quota: 0 };
}

export async function requestPersistence(): Promise<boolean> {
  const nav = navigator as Navigator & { persist?: () => Promise<boolean> };
  if (!nav.persist) return false;
  try {
    return await nav.persist();
  } catch {
    return false;
  }
}
