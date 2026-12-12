import type { Circuit, Library } from '../engine/types';

/** Spielstand – wird lokal in IndexedDB gespeichert. */
export interface SaveState {
  version: 1;
  completed: string[];
  /** Selbst gebaute Bausteine (aus Aufgaben und der Freien Werkstatt). */
  library: Library;
  /** Zwischenstände je Aufgabe. */
  drafts: Record<string, Circuit>;
  sandbox: Circuit | null;
}

export const emptySave = (): SaveState => ({
  version: 1,
  completed: [],
  library: {},
  drafts: {},
  sandbox: null,
});

const DB = 'logic-factory';
const STORE = 'kv';
const KEY = 'save';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadSave(): Promise<SaveState> {
  try {
    const db = await open();
    const value = await new Promise<unknown>((resolve, reject) => {
      const req = db.transaction(STORE).objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (value && typeof value === 'object' && (value as SaveState).version === 1) {
      return { ...emptySave(), ...(value as SaveState) };
    }
  } catch (e) {
    console.warn('Spielstand konnte nicht geladen werden', e);
  }
  return emptySave();
}

export async function writeSave(state: SaveState): Promise<void> {
  try {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(state, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (e) {
    console.warn('Spielstand konnte nicht gespeichert werden', e);
  }
}
