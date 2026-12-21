/// <reference lib="dom" />
/**
 * Where saves live: IndexedDB, which holds far more than localStorage (whose few megabytes a
 * handful of saves used up, for every game on the same site). The rest of the game reads and
 * writes through a copy in memory, loaded once at start, so the save code stays synchronous;
 * each write is sent on to IndexedDB in order. Saves left in localStorage by earlier versions
 * move across on the first start and are then removed from it, freeing that space.
 * Without IndexedDB (a locked-down browser) it falls back to localStorage.
 */
const DB = 'history-unfolded';
const STORE = 'saves';
/** keys of the save data that used to sit in localStorage */
const OURS = (k: string) =>
  k.startsWith('hu-save-') || k === 'hu-saves-index-v2' || k === 'history-unfolded-forge-save-v1';

const mem = new Map<string, string>();
let db: IDBDatabase | null = null;
let ready = false;
/** the last write IndexedDB refused, reported by the next save */
let failed: string | null = null;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

function readAll(d: IDBDatabase): Promise<[string, string][]> {
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, 'readonly');
    const os = tx.objectStore(STORE);
    const keys = os.getAllKeys();
    const vals = os.getAll();
    tx.oncomplete = () =>
      resolve((keys.result as IDBValidKey[]).map((k, i) => [String(k), vals.result[i] as string]));
    tx.onerror = () => reject(tx.error);
  });
}

const reasonOf = (e: DOMException | null | undefined) =>
  e?.name === 'QuotaExceededError' ? 'browser storage is full' : 'the save was not written';

function send(fn: (os: IDBObjectStore) => void) {
  if (!db) return;
  try {
    const tx = db.transaction(STORE, 'readwrite');
    fn(tx.objectStore(STORE));
    const fail = () => {
      failed = reasonOf(tx.error);
    };
    tx.onerror = fail;
    tx.onabort = fail;
  } catch {
    failed = 'the save was not written';
  }
}

/** writes gathered by store.atomic: key -> new value (null = remove), and what was there before */
let batch: { ops: Map<string, string | null>; prev: Map<string, string | null> } | null = null;

/**
 * How the saving stands, for the screen: writes still on their way to the disk, the time of the
 * last one that arrived, and the last failure. "Saved" is only said once IndexedDB has committed.
 */
export interface SaveState {
  pending: number;
  savedAt: number;
  error: string | null;
}
let state: SaveState = { pending: 0, savedAt: 0, error: null };
const listeners = new Set<() => void>();
const setState = (next: Partial<SaveState>) => {
  state = { ...state, ...next };
  for (const l of listeners) l();
};
export const saveState = () => state;
export function onSaveState(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Open the store and load it into memory; call (and wait for) once before the game starts. */
export async function initStore(): Promise<void> {
  if (ready) return;
  try {
    if (typeof indexedDB === 'undefined') throw new Error('no IndexedDB');
    db = await open();
    for (const [k, v] of await readAll(db)) mem.set(k, v);
    // move what earlier versions left in localStorage, then free it
    const old = Object.keys(localStorage).filter(OURS);
    if (old.length) {
      const moved: [string, string][] = [];
      for (const k of old) {
        const v = localStorage.getItem(k);
        if (v !== null && !mem.has(k)) moved.push([k, v]);
      }
      await new Promise<void>((resolve, reject) => {
        const tx = db!.transaction(STORE, 'readwrite');
        const os = tx.objectStore(STORE);
        for (const [k, v] of moved) os.put(v, k);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      for (const [k, v] of moved) mem.set(k, v);
      for (const k of old) localStorage.removeItem(k);
    }
  } catch {
    db = null;
  }
  ready = true;
}

/** Ask the browser not to clear the saves under storage pressure (granted silently or not). */
export function persistStore() {
  try {
    void navigator.storage?.persist?.();
  } catch {
    /* not offered here */
  }
}

/** The save storage, synchronous: IndexedDB through the copy in memory, else localStorage. */
export const store = {
  get(k: string): string | null {
    if (!db) return localStorage.getItem(k);
    return mem.get(k) ?? null;
  },
  set(k: string, v: string) {
    if (batch) {
      if (!batch.prev.has(k)) batch.prev.set(k, this.get(k));
      batch.ops.set(k, v);
    }
    if (!db) return localStorage.setItem(k, v);
    mem.set(k, v);
    if (!batch) send(os => os.put(v, k));
  },
  remove(k: string) {
    if (batch) {
      if (!batch.prev.has(k)) batch.prev.set(k, this.get(k));
      batch.ops.set(k, null);
    }
    if (!db) return localStorage.removeItem(k);
    mem.delete(k);
    if (!batch) send(os => os.delete(k));
  },
  /**
   * Every write `fn` makes lands together or not at all: one IndexedDB transaction for a save,
   * its index and the old saves it replaces. If `fn` throws, or the browser refuses the
   * transaction, what was there before is put back, so the last good save is never lost to a
   * half-written one. Resolves null once the data is committed, else the reason it was not.
   */
  atomic(fn: () => void): Promise<string | null> {
    if (batch) {
      // already inside a batch: part of it
      fn();
      return Promise.resolve(null);
    }
    const b = (batch = { ops: new Map(), prev: new Map() });
    const undo = () => {
      for (const [k, was] of b.prev) {
        // only where nothing newer has been written since
        const now = db ? (mem.get(k) ?? null) : localStorage.getItem(k);
        if (now !== (b.ops.get(k) ?? null)) continue;
        if (db) {
          if (was === null) mem.delete(k);
          else mem.set(k, was);
        } else {
          try {
            if (was === null) localStorage.removeItem(k);
            else localStorage.setItem(k, was);
          } catch {
            /* nothing more to do */
          }
        }
      }
    };
    try {
      fn();
    } catch (e) {
      batch = null;
      undo();
      throw e;
    }
    batch = null;
    if (!db || !b.ops.size) {
      setState({ savedAt: Date.now(), error: null });
      return Promise.resolve(null);
    }
    setState({ pending: state.pending + 1 });
    return new Promise(resolve => {
      const done = (why: string | null) => {
        if (why) undo();
        setState({
          pending: Math.max(0, state.pending - 1),
          ...(why ? { error: why } : { savedAt: Date.now(), error: null }),
        });
        resolve(why);
      };
      try {
        const tx = db!.transaction(STORE, 'readwrite');
        const os = tx.objectStore(STORE);
        for (const [k, v] of b.ops) {
          if (v === null) os.delete(k);
          else os.put(v, k);
        }
        tx.oncomplete = () => done(null);
        tx.onerror = () => done(reasonOf(tx.error));
        tx.onabort = () => done(reasonOf(tx.error));
      } catch {
        done('the save was not written');
      }
    });
  },
  keys(): string[] {
    return db ? [...mem.keys()] : Object.keys(localStorage);
  },
  /** a refused write since the last call, if any */
  takeFailure(): string | null {
    const f = failed;
    failed = null;
    return f;
  },
};
