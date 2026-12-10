/**
 * On-device persistence. IndexedDB is the primary local database (large quota, survives refresh);
 * localStorage is the fallback when IndexedDB isn't available (e.g. some private-browsing modes);
 * memory is the last resort so the app still runs (with a visible warning).
 */
export type LocalKind = 'indexeddb' | 'localstorage' | 'memory';
export interface LocalAdapter {
  kind: LocalKind;
  loadAll(): Promise<Record<string, unknown>>;
  put(key: string, value: unknown): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = 'gate-prep-tracker';
const STORE = 'kv';
const LS_PREFIX = 'gate-prep:';

function idbOpen(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB blocked'));
  });
}

async function indexedDbAdapter(): Promise<LocalAdapter> {
  const db = await idbOpen();
  const tx = <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> =>
    new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const r = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(r ? r.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  return {
    kind: 'indexeddb',
    async loadAll() {
      const out: Record<string, unknown> = {};
      await new Promise<void>((resolve, reject) => {
        const t = db.transaction(STORE, 'readonly');
        const req = t.objectStore(STORE).openCursor();
        req.onsuccess = () => {
          const c = req.result;
          if (c) { out[String(c.key)] = c.value; c.continue(); }
        };
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
      return out;
    },
    async put(key, value) {
      await tx('readwrite', (s) => s.put(value, key));
    },
    async clear() {
      await tx('readwrite', (s) => s.clear());
    },
  };
}

function localStorageAdapter(): LocalAdapter {
  return {
    kind: 'localstorage',
    async loadAll() {
      const out: Record<string, unknown> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (!k.startsWith(LS_PREFIX)) continue;
        try { out[k.slice(LS_PREFIX.length)] = JSON.parse(localStorage.getItem(k)!); } catch { /* skip corrupt key */ }
      }
      return out;
    },
    async put(key, value) {
      localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
    },
    async clear() {
      Object.keys(localStorage).filter((k) => k.startsWith(LS_PREFIX)).forEach((k) => localStorage.removeItem(k));
    },
  };
}

function memoryAdapter(): LocalAdapter {
  const m = new Map<string, unknown>();
  return {
    kind: 'memory',
    async loadAll() { return Object.fromEntries(m); },
    async put(k, v) { m.set(k, v); },
    async clear() { m.clear(); },
  };
}

export async function openLocal(): Promise<LocalAdapter> {
  try {
    if (typeof indexedDB !== 'undefined') return await indexedDbAdapter();
  } catch { /* fall through */ }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_PREFIX + '__probe', '1');
      localStorage.removeItem(LS_PREFIX + '__probe');
      return localStorageAdapter();
    }
  } catch { /* fall through */ }
  return memoryAdapter();
}
