import {
  MAX_WIDTH,
  maskOf,
  type Circuit,
  type CNode,
  type ComponentDef,
  type Library,
  type Port,
  type Wire,
} from '../engine/types';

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
  /** Zeitpunkt der letzten Speicherung (ms), für die Auswahl zwischen IndexedDB und Notfallkopie. */
  savedAt?: number;
}

export const emptySave = (): SaveState => ({
  version: 2,
  completed: [],
  assisted: [],
  library: {},
  drafts: {},
  sandbox: null,
});

/** Ergebnis eines Ladevorgangs inklusive Hinweisen auf reparierte/verworfene Daten. */
export interface SaveLoadResult {
  state: SaveState;
  warnings: string[];
}

const NODE_KINDS: CNode['kind'][] = ['INPUT', 'OUTPUT', 'COMP', 'CONST'];
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNodeKind = (v: unknown): v is CNode['kind'] => typeof v === 'string' && (NODE_KINDS as string[]).includes(v);

const clampWidth = (v: unknown): number => {
  const n = isNumber(v) ? Math.trunc(v) : 1;
  return Math.min(MAX_WIDTH, Math.max(1, n));
};

const DB = 'logic-factory';
const STORE = 'kv';
const KEY = 'save';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Die Datenbank ist blockiert.'));
  });
}

/** Grobe Formprüfung, ohne die Inhalte zu reparieren. */
export function isCircuit(value: unknown): value is Circuit {
  return isRecord(value) && Array.isArray(value.nodes) && Array.isArray(value.wires);
}

function normalizePort(raw: unknown): Port | null {
  if (typeof raw === 'string') return { name: raw, width: 1 };
  if (!isRecord(raw) || typeof raw.name !== 'string' || !raw.name) return null;
  return { name: raw.name, width: clampWidth(raw.width) };
}

function portWasClamped(raw: unknown, port: Port): boolean {
  return isRecord(raw) && isNumber(raw.width) && raw.width !== port.width;
}

function normalizeCircuit(raw: unknown, label: string, warnings: string[]): Circuit | null {
  if (!isRecord(raw) || !Array.isArray(raw.nodes) || !Array.isArray(raw.wires)) {
    warnings.push(`${label} war beschädigt und wurde verworfen.`);
    return null;
  }
  const nodes: CNode[] = [];
  const ids = new Set<string>();
  let droppedNodes = 0;
  let clampedWidth = false;
  for (const item of raw.nodes) {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id || !isNodeKind(item.kind) || ids.has(item.id)) {
      droppedNodes += 1;
      continue;
    }
    ids.add(item.id);
    const width = clampWidth(item.width);
    if (isNumber(item.width) && item.width !== width) clampedWidth = true;
    const node: CNode = {
      id: item.id,
      kind: item.kind,
      x: isNumber(item.x) ? item.x : 0,
      y: isNumber(item.y) ? item.y : 0,
    };
    if (typeof item.type === 'string') node.type = item.type;
    if (typeof item.label === 'string') node.label = item.label;
    if (item.fixed === true) node.fixed = true;
    if (isNumber(item.width)) node.width = width;
    if (isNumber(item.value)) node.value = item.value & maskOf(width);
    nodes.push(node);
  }
  const wires: Wire[] = [];
  let droppedWires = 0;
  for (const item of raw.wires) {
    if (!isRecord(item) || typeof item.id !== 'string' || !isRecord(item.from) || !isRecord(item.to)) {
      droppedWires += 1;
      continue;
    }
    const { from, to } = item;
    if (typeof from.node !== 'string' || !isNumber(from.pin) || typeof to.node !== 'string' || !isNumber(to.pin)) {
      droppedWires += 1;
      continue;
    }
    if (!ids.has(from.node) || !ids.has(to.node)) {
      droppedWires += 1;
      continue;
    }
    wires.push({
      id: item.id,
      from: { node: from.node, pin: Math.max(0, Math.trunc(from.pin)) },
      to: { node: to.node, pin: Math.max(0, Math.trunc(to.pin)) },
    });
  }
  if (droppedNodes) warnings.push(`${label}: ${droppedNodes} ungültige Knoten wurden entfernt.`);
  if (droppedWires) warnings.push(`${label}: ${droppedWires} ungültige Leitungen wurden entfernt.`);
  if (clampedWidth) warnings.push(`${label}: Eine Busbreite wurde auf ${MAX_WIDTH} Bit begrenzt.`);
  return { nodes, wires };
}

function normalizeDef(id: string, raw: unknown, warnings: string[]): ComponentDef | null {
  if (
    !isRecord(raw) ||
    typeof raw.name !== 'string' ||
    !raw.name ||
    !Array.isArray(raw.inputs) ||
    !Array.isArray(raw.outputs)
  ) {
    warnings.push(`Der Baustein „${id}“ war beschädigt und wurde verworfen.`);
    return null;
  }
  const rawInputs = raw.inputs as unknown[];
  const rawOutputs = raw.outputs as unknown[];
  const inputs = rawInputs.map(normalizePort);
  const outputs = rawOutputs.map(normalizePort);
  if (inputs.some((p) => !p) || outputs.some((p) => !p)) {
    warnings.push(`Der Baustein „${id}“ hatte ungültige Anschlüsse und wurde verworfen.`);
    return null;
  }
  const inPorts = inputs as Port[];
  const outPorts = outputs as Port[];
  if (
    inPorts.some((p, i) => portWasClamped(rawInputs[i], p)) ||
    outPorts.some((p, i) => portWasClamped(rawOutputs[i], p))
  ) {
    warnings.push(`Der Baustein „${id}“: Eine Busbreite wurde auf ${MAX_WIDTH} Bit begrenzt.`);
  }
  let circuit: Circuit | undefined;
  if (raw.circuit != null) {
    circuit = normalizeCircuit(raw.circuit, `Der Baustein „${id}“`, warnings) ?? undefined;
    if (!circuit) return null;
  }
  const readNodeList = (v: unknown): string[] | null =>
    Array.isArray(v) && v.every((x): x is string => typeof x === 'string') ? v : null;
  const nodesKnown = (list: string[]) => !!circuit && list.every((n) => circuit!.nodes.some((c) => c.id === n));
  let inputNodes = readNodeList(raw.inputNodes);
  let outputNodes = readNodeList(raw.outputNodes);
  if (circuit) {
    if (!inputNodes || inputNodes.length !== inPorts.length || !nodesKnown(inputNodes)) {
      const derived = circuit.nodes.filter((n) => n.kind === 'INPUT').map((n) => n.id);
      if (derived.length === inPorts.length) inputNodes = derived;
      else {
        warnings.push(`Der Baustein „${id}“ hat eine unvollständige Schnittstelle und wurde verworfen.`);
        return null;
      }
    }
    if (!outputNodes || outputNodes.length !== outPorts.length || !nodesKnown(outputNodes)) {
      const derived = circuit.nodes.filter((n) => n.kind === 'OUTPUT').map((n) => n.id);
      if (derived.length === outPorts.length) outputNodes = derived;
      else {
        warnings.push(`Der Baustein „${id}“ hat eine unvollständige Schnittstelle und wurde verworfen.`);
        return null;
      }
    }
  }
  const def: ComponentDef = { id, name: raw.name, inputs: inPorts, outputs: outPorts };
  if (circuit) def.circuit = circuit;
  if (inputNodes) def.inputNodes = inputNodes;
  if (outputNodes) def.outputNodes = outputNodes;
  if (typeof raw.symbol === 'string') def.symbol = raw.symbol;
  if (typeof raw.description === 'string') def.description = raw.description;
  if (raw.primitive === true) def.primitive = true;
  if (raw.sequential === true) def.sequential = true;
  if (raw.hidden === true) def.hidden = true;
  if (raw.labelPins === true) def.labelPins = true;
  return def;
}

/**
 * Bringt einen gespeicherten oder importierten Spielstand auf das aktuelle Format und
 * repariert/verwirft beschädigte Teile mit einer verständlichen Warnung.
 * Version 1 kannte nur Einzelbit-Anschlüsse (Strings) und einen 4-Bit-Addierer aus Einzelleitungen.
 */
export function migrateWithWarnings(raw: unknown): SaveLoadResult | null {
  if (!isRecord(raw) || (raw.version !== 1 && raw.version !== 2)) return null;
  const warnings: string[] = [];
  const completed = Array.isArray(raw.completed)
    ? raw.completed.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];
  const assisted = Array.isArray(raw.assisted)
    ? raw.assisted.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];

  const library: Library = {};
  if (raw.library != null) {
    if (!isRecord(raw.library)) warnings.push('Die Bausteinbibliothek war beschädigt und wurde verworfen.');
    else {
      for (const [id, value] of Object.entries(raw.library)) {
        if (RESERVED_KEYS.has(id)) {
          warnings.push(`Der Bausteinname „${id}“ ist reserviert und wurde ignoriert.`);
          continue;
        }
        const def = normalizeDef(id, value, warnings);
        if (def) library[id] = def;
      }
    }
  }

  const drafts: Record<string, Circuit> = {};
  if (raw.drafts != null) {
    if (!isRecord(raw.drafts)) warnings.push('Die Zwischenstände waren beschädigt und wurden verworfen.');
    else {
      for (const [id, value] of Object.entries(raw.drafts)) {
        if (RESERVED_KEYS.has(id)) {
          warnings.push(`Der Zwischenstand „${id}“ hat einen reservierten Namen und wurde ignoriert.`);
          continue;
        }
        const circuit = normalizeCircuit(value, `Der Zwischenstand zu „${id}“`, warnings);
        if (circuit) drafts[id] = circuit;
      }
    }
  }

  const sandbox = raw.sandbox == null ? null : normalizeCircuit(raw.sandbox, 'Die Freie Werkstatt', warnings);

  let done = completed;
  if (raw.version === 1) {
    // Der alte 4-Bit-Addierer hatte einzelne Leitungen und keinen Übertrag-Eingang: neu bauen lassen.
    delete library.ADD4;
    delete drafts.add4;
    done = completed.filter((id) => id !== 'add4');
  }

  const state: SaveState = { ...emptySave(), completed: done, assisted, library, drafts, sandbox };
  if (isNumber(raw.savedAt)) state.savedAt = raw.savedAt;
  return { state, warnings };
}

/** Kompatible Kurzform ohne Warnungen (für Tests und ältere Aufrufer). */
export function migrate(raw: unknown): SaveState | null {
  return migrateWithWarnings(raw)?.state ?? null;
}

const MIRROR = 'logic-factory-save-mirror';

/** Synchron geschriebene Notfallkopie; rettet die letzten Änderungen auch bei pagehide. */
function writeMirror(state: SaveState): boolean {
  try {
    localStorage.setItem(MIRROR, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function readMirror(): unknown {
  try {
    const raw = localStorage.getItem(MIRROR);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

async function readIndexedDb(): Promise<unknown> {
  let db: IDBDatabase | null = null;
  try {
    const database = await open();
    db = database;
    return await new Promise<unknown>((resolve, reject) => {
      const req = database.transaction(STORE).objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db?.close();
  }
}

export async function loadSave(): Promise<SaveLoadResult> {
  let idbValue: unknown;
  let idbHadValue = false;
  if (typeof indexedDB !== 'undefined') {
    try {
      idbValue = await readIndexedDb();
      idbHadValue = idbValue !== undefined;
    } catch (e) {
      console.warn('Spielstand konnte nicht aus IndexedDB geladen werden', e);
    }
  }
  const idb = idbHadValue ? migrateWithWarnings(idbValue) : null;
  const mirror = migrateWithWarnings(readMirror());
  if (idb && mirror) {
    // Beim Schließen kann IndexedDB hinter der synchronen Notfallkopie zurückliegen.
    if ((mirror.state.savedAt ?? 0) > (idb.state.savedAt ?? 0)) {
      return {
        state: mirror.state,
        warnings: ['Die Notfallkopie war neuer als der IndexedDB-Spielstand.', ...mirror.warnings],
      };
    }
    return idb;
  }
  if (idb) return idb;
  const warnings: string[] = [];
  if (idbHadValue) warnings.push('Der gespeicherte Spielstand hatte ein unbekanntes Format.');
  if (mirror) {
    return {
      state: mirror.state,
      warnings: [...warnings, 'Der Spielstand wurde aus der Notfallkopie geladen.', ...mirror.warnings],
    };
  }
  return { state: emptySave(), warnings };
}

/** Speichert den Spielstand und meldet, ob er dauerhaft geschrieben werden konnte. */
export async function writeSave(state: SaveState): Promise<boolean> {
  // Zuerst synchron spiegeln: rettet pagehide/Reload auch dann, wenn IndexedDB nicht mehr schreibt.
  const stamped: SaveState = { ...state, savedAt: Date.now() };
  const mirrored = writeMirror(stamped);
  if (typeof indexedDB === 'undefined') return mirrored;
  let db: IDBDatabase | null = null;
  try {
    const database = await open();
    db = database;
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(stamped, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch (e) {
    console.warn('Spielstand konnte nicht in IndexedDB gespeichert werden', e);
    return mirrored;
  } finally {
    db?.close();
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

export async function importSave(file: File): Promise<SaveLoadResult | null> {
  try {
    return migrateWithWarnings(JSON.parse(await file.text()));
  } catch {
    return null;
  }
}
