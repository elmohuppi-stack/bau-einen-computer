import type { Circuit, ComponentDef, Library } from '../engine/types';

/** Spielstand – wird lokal in IndexedDB gespeichert. */
export interface SaveState {
  version: 2;
  completed: string[];
  /** Aufgaben, die nur mit geladener Musterlösung bestanden wurden. */
  assisted: string[];
  /** Selbst gebaute Bausteine (aus Aufgaben und der Freien Werkstatt). Jeder Baustein ist eine unveränderliche Kopie. */
  library: Library;
  /** Zwischenstände je Aufgabe. */
  drafts: Record<string, Circuit>;
  sandbox: Circuit | null;
}

export const emptySave = (): SaveState => ({
  version: 2,
  completed: [],
  assisted: [],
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

/**
 * Bringt einen gespeicherten oder importierten Spielstand auf das aktuelle Format.
 * Version 1 kannte nur Einzelbit-Anschlüsse (Strings) und einen 4-Bit-Addierer aus Einzelleitungen.
 */
export function migrate(raw: unknown): SaveState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== 1 && r.version !== 2) return null;
  const base = emptySave();
  const completed = Array.isArray(r.completed) ? r.completed.filter((x): x is string => typeof x === 'string') : [];
  const library: Library = {};
  const lib = r.library && typeof r.library === 'object' ? (r.library as Record<string, unknown>) : {};
  for (const [id, d] of Object.entries(lib)) {
    if (!d || typeof d !== 'object') continue;
    const def = d as Record<string, unknown>;
    if (!Array.isArray(def.inputs) || !Array.isArray(def.outputs) || typeof def.name !== 'string') continue;
    const port = (p: unknown) => (typeof p === 'string' ? { name: p, width: 1 } : (p as { name: string; width: number }));
    library[id] = { ...(def as unknown as ComponentDef), id, inputs: def.inputs.map(port), outputs: def.outputs.map(port) };
  }
  const drafts = r.drafts && typeof r.drafts === 'object' ? { ...(r.drafts as Record<string, Circuit>) } : {};
  let done = completed;
  if (r.version === 1) {
    // Der alte 4-Bit-Addierer hatte einzelne Leitungen und keinen Übertrag-Eingang: neu bauen lassen.
    delete library.ADD4;
    delete drafts.add4;
    done = completed.filter((id) => id !== 'add4');
  }
  return {
    ...base,
    completed: done,
    assisted: Array.isArray(r.assisted) ? r.assisted.filter((x): x is string => typeof x === 'string') : [],
    library,
    drafts,
    sandbox: r.sandbox && typeof r.sandbox === 'object' ? (r.sandbox as Circuit) : null,
  };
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
    const state = migrate(value);
    if (state) return state;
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

export function exportSave(state: SaveState): void {
  const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `logic-factory-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importSave(file: File): Promise<SaveState | null> {
  try {
    return migrate(JSON.parse(await file.text()));
  } catch {
    return null;
  }
}
