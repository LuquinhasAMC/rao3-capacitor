// IndexedDB mínimo para blobs grandes (capítulos, traduções).
// Por que não localStorage: a cota (~5MB) é dividida com histórico,
// favoritos e ajustes — páginas inteiras do AO3 estouravam a cota e
// quebravam TODAS as escritas (histórico "salva uma hora, outra não").
// Com fallback em memória quando IndexedDB não existir (ex.: testes).
const DB_NAME = 'rao3-db';
const DB_VERSION = 2;

type StoreName = 'chapters' | 'kv' | 'dicts';

let dbPromise: Promise<IDBDatabase> | null = null;
let noIdb = false;
const memFallback = new Map<string, string>();

function memKey(store: StoreName, key: string): string {
  return `${store}:${key}`;
}

function openDb(): Promise<IDBDatabase | null> {
  if (noIdb || typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('chapters')) db.createObjectStore('chapters');
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
          if (!db.objectStoreNames.contains('dicts')) db.createObjectStore('dicts');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('idb-open-failed'));
        req.onblocked = () => reject(new Error('idb-blocked'));
      } catch (e) {
        reject(e instanceof Error ? e : new Error('idb-open-failed'));
      }
    }).catch(() => {
      noIdb = true;
      dbPromise = null;
      return null as unknown as IDBDatabase;
    });
  }
  return dbPromise;
}

function run<T>(store: StoreName, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    void openDb().then((db) => {
      if (!db) { reject(new Error('idb-unavailable')); return; }
      try {
        const tx = db.transaction(store, mode);
        const req = op(tx.objectStore(store));
        req.onsuccess = () => resolve(req.result as T);
        req.onerror = () => reject(req.error ?? new Error('idb-op-failed'));
      } catch (e) {
        reject(e instanceof Error ? e : new Error('idb-op-failed'));
      }
    });
  });
}

export async function idbGet(store: StoreName, key: string): Promise<string | null> {
  if (noIdb || typeof indexedDB === 'undefined') return memFallback.get(memKey(store, key)) ?? null;
  try {
    const v = await run(store, 'readonly', (s) => s.get(key));
    return typeof v === 'string' ? v : null;
  } catch {
    return memFallback.get(memKey(store, key)) ?? null;
  }
}

export async function idbSet(store: StoreName, key: string, value: string): Promise<void> {
  if (noIdb || typeof indexedDB === 'undefined') {
    memFallback.set(memKey(store, key), value);
    return;
  }
  try {
    await run(store, 'readwrite', (s) => s.put(value, key));
  } catch {
    memFallback.set(memKey(store, key), value);
  }
}

export async function idbDel(store: StoreName, key: string): Promise<void> {
  memFallback.delete(memKey(store, key));
  if (noIdb || typeof indexedDB === 'undefined') return;
  try {
    await run(store, 'readwrite', (s) => s.delete(key));
  } catch { /* segue */ }
}

export async function idbClear(store: StoreName): Promise<void> {
  for (const k of [...memFallback.keys()]) {
    if (k.startsWith(`${store}:`)) memFallback.delete(k);
  }
  if (noIdb || typeof indexedDB === 'undefined') return;
  try {
    await run(store, 'readwrite', (s) => s.clear());
  } catch { /* segue */ }
}

export async function idbKeys(store: StoreName): Promise<string[]> {
  const mem = [...memFallback.keys()]
    .filter((k) => k.startsWith(`${store}:`))
    .map((k) => k.slice(store.length + 1));
  if (noIdb || typeof indexedDB === 'undefined') return mem;
  try {
    const keys = await run(store, 'readonly', (s) => s.getAllKeys());
    const out = (keys as unknown[]).filter((k): k is string => typeof k === 'string');
    return [...new Set([...out, ...mem])];
  } catch {
    return mem;
  }
}
