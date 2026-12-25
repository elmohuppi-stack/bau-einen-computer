import { t } from '../i18n';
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
  version: 3;
  completed: string[];
  /** Aufgaben, die nur mit geladener Musterlösung bestanden wurden. */
  assisted: string[];
  /** Aufgaben, deren Zwischenstand auf der geladenen Musterlösung beruht (bis „Neu beginnen“). */
  solutionLoaded: string[];
  /** Selbst gebaute Bausteine (aus Aufgaben und der Freien Werkstatt). Jeder Baustein ist eine unveränderliche Kopie. */
  library: Library;
  /** Zwischenstände je Aufgabe. */
  drafts: Record<string, Circuit>;
  sandbox: Circuit | null;
  /** Gewählte Antwort je Vorhersagefrage. */
  predictions: Record<string, number>;
  /** Zeitpunkt der letzten Speicherung (ms), für die Auswahl zwischen IndexedDB und Notfallkopie. */
  savedAt?: number;
}

export const emptySave = (): SaveState => ({
  version: 3,
  completed: [],
  assisted: [],
  solutionLoaded: [],
  library: {},
  drafts: {},
  sandbox: null,
  predictions: {},
});

/** Ergebnis eines Ladevorgangs inklusive Hinweisen auf reparierte/verworfene Daten. */
export interface SaveLoadResult {
  state: SaveState;
  warnings: string[];
  /** Gespeicherte Daten, die diese Version nicht lesen kann (z. B. von einer neueren Version). */
  unreadable?: unknown;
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
const BACKUP_KEY = 'save-backup';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error(t('Die Datenbank ist blockiert.', 'The database is blocked.')));
  });
}

/** Kann diese Version den Spielstand grundsätzlich lesen? */
const isReadable = (raw: unknown): boolean =>
  isRecord(raw) && (raw.version === 1 || raw.version === 2 || raw.version === 3);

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
    warnings.push(t(`${label} war beschädigt und wurde verworfen.`, `${label} was damaged and has been discarded.`));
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
    const order = item.pinOrder as { i?: unknown; o?: unknown } | undefined;
    if (order && typeof order === 'object') {
      const slots = (v: unknown) => (Array.isArray(v) && v.length <= 64 && v.every(Number.isInteger) ? v : undefined);
      node.pinOrder = { i: slots(order.i), o: slots(order.o) };
    }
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
  if (droppedNodes)
    warnings.push(
      t(
        `${label}: ${droppedNodes} ungültige Knoten wurden entfernt.`,
        `${label}: ${droppedNodes} invalid nodes were removed.`,
      ),
    );
  if (droppedWires)
    warnings.push(
      t(
        `${label}: ${droppedWires} ungültige Leitungen wurden entfernt.`,
        `${label}: ${droppedWires} invalid wires were removed.`,
      ),
    );
  if (clampedWidth)
    warnings.push(
      t(
        `${label}: Eine Busbreite wurde auf ${MAX_WIDTH} Bit begrenzt.`,
        `${label}: a bus width was limited to ${MAX_WIDTH} bits.`,
      ),
    );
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
    warnings.push(
      t(`Der Baustein „${id}“ war beschädigt und wurde verworfen.`, `Part “${id}” was damaged and has been discarded.`),
    );
    return null;
  }
  const rawInputs = raw.inputs as unknown[];
  const rawOutputs = raw.outputs as unknown[];
  const inputs = rawInputs.map(normalizePort);
  const outputs = rawOutputs.map(normalizePort);
  if (inputs.some((p) => !p) || outputs.some((p) => !p)) {
    warnings.push(
      t(
        `Der Baustein „${id}“ hatte ungültige Anschlüsse und wurde verworfen.`,
        `Part “${id}” had invalid terminals and has been discarded.`,
      ),
    );
    return null;
  }
  const inPorts = inputs as Port[];
  const outPorts = outputs as Port[];
  if (
    inPorts.some((p, i) => portWasClamped(rawInputs[i], p)) ||
    outPorts.some((p, i) => portWasClamped(rawOutputs[i], p))
  ) {
    warnings.push(
      t(
        `Der Baustein „${id}“: Eine Busbreite wurde auf ${MAX_WIDTH} Bit begrenzt.`,
        `Part “${id}”: a bus width was limited to ${MAX_WIDTH} bits.`,
      ),
    );
  }
  let circuit: Circuit | undefined;
  if (raw.circuit != null) {
    circuit = normalizeCircuit(raw.circuit, t(`Der Baustein „${id}“`, `Part “${id}”`), warnings) ?? undefined;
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
        warnings.push(
          t(
            `Der Baustein „${id}“ hat eine unvollständige Schnittstelle und wurde verworfen.`,
            `Part “${id}” has an incomplete interface and has been discarded.`,
          ),
        );
        return null;
      }
    }
    if (!outputNodes || outputNodes.length !== outPorts.length || !nodesKnown(outputNodes)) {
      const derived = circuit.nodes.filter((n) => n.kind === 'OUTPUT').map((n) => n.id);
      if (derived.length === outPorts.length) outputNodes = derived;
      else {
        warnings.push(
          t(
            `Der Baustein „${id}“ hat eine unvollständige Schnittstelle und wurde verworfen.`,
            `Part “${id}” has an incomplete interface and has been discarded.`,
          ),
        );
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
 * Bis Version 2 hatte der Multiplexer die Anschlüsse a (Steuerung), b (bei 1), c (bei 0). Seit Version 3 heißen sie
 * wie beim 4-Bit-Multiplexer sel, a (bei 0), b (bei 1). Vertauscht deshalb die Leitungen an den Anschlüssen 1 und 2.
 */
function swapMuxWires(circuit: Circuit): void {
  const mux = new Set(circuit.nodes.filter((n) => n.kind === 'COMP' && n.type === 'MUX').map((n) => n.id));
  for (const w of circuit.wires) {
    if (mux.has(w.to.node) && (w.to.pin === 1 || w.to.pin === 2)) w.to.pin = 3 - w.to.pin;
  }
}

function renameMuxPins(def: ComponentDef): void {
  if (def.inputs.length !== 3 || def.inputNodes?.length !== 3) return;
  const [control, whenOne, whenZero] = def.inputNodes;
  def.inputNodes = [control, whenZero, whenOne];
  def.inputs = ['sel', 'a', 'b'].map((name) => ({ name, width: 1 }));
  def.description = 'Wählt aus: sel = 0 → a, sel = 1 → b.';
  def.inputNodes.forEach((id, i) => {
    const node = def.circuit?.nodes.find((n) => n.id === id);
    if (node) node.label = def.inputs[i].name;
  });
}

/**
 * Bringt einen gespeicherten oder importierten Spielstand auf das aktuelle Format und
 * repariert/verwirft beschädigte Teile mit einer verständlichen Warnung.
 * Version 1 kannte nur Einzelbit-Anschlüsse (Strings) und einen 4-Bit-Addierer aus Einzelleitungen.
 */
export function migrateWithWarnings(raw: unknown): SaveLoadResult | null {
  if (!isRecord(raw) || !isReadable(raw)) return null;
  const warnings: string[] = [];
  const completed = Array.isArray(raw.completed)
    ? raw.completed.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];
  const assisted = Array.isArray(raw.assisted)
    ? raw.assisted.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];

  const library: Library = {};
  if (raw.library != null) {
    if (!isRecord(raw.library))
      warnings.push(
        t(
          'Die Bausteinbibliothek war beschädigt und wurde verworfen.',
          'The part library was damaged and has been discarded.',
        ),
      );
    else {
      for (const [id, value] of Object.entries(raw.library)) {
        if (RESERVED_KEYS.has(id)) {
          warnings.push(
            t(
              `Der Bausteinname „${id}“ ist reserviert und wurde ignoriert.`,
              `The part name “${id}” is reserved and was ignored.`,
            ),
          );
          continue;
        }
        const def = normalizeDef(id, value, warnings);
        if (def) library[id] = def;
      }
    }
  }

  const drafts: Record<string, Circuit> = {};
  if (raw.drafts != null) {
    if (!isRecord(raw.drafts))
      warnings.push(
        t(
          'Die Zwischenstände waren beschädigt und wurden verworfen.',
          'The drafts were damaged and have been discarded.',
        ),
      );
    else {
      for (const [id, value] of Object.entries(raw.drafts)) {
        if (RESERVED_KEYS.has(id)) {
          warnings.push(
            t(
              `Der Zwischenstand „${id}“ hat einen reservierten Namen und wurde ignoriert.`,
              `Draft “${id}” has a reserved name and was ignored.`,
            ),
          );
          continue;
        }
        const circuit = normalizeCircuit(value, t(`Der Zwischenstand zu „${id}“`, `The draft for “${id}”`), warnings);
        if (circuit) drafts[id] = circuit;
      }
    }
  }

  const sandbox =
    raw.sandbox == null ? null : normalizeCircuit(raw.sandbox, t('Die Freie Werkstatt', 'The free workshop'), warnings);

  // Ältere Spielstände kennen das Feld nicht: Dort gilt der Zwischenstand einer „mit Lösung“ markierten Aufgabe als geladen.
  const solutionLoaded = Array.isArray(raw.solutionLoaded)
    ? raw.solutionLoaded.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : assisted.filter((id) => drafts[id]);

  let done = completed;
  if (raw.version === 1) {
    // Der alte 4-Bit-Addierer hatte einzelne Leitungen und keinen Übertrag-Eingang: neu bauen lassen.
    delete library.ADD4;
    delete drafts.add4;
    done = completed.filter((id) => id !== 'add4');
  }

  if (raw.version !== 3) {
    for (const def of Object.values(library)) if (def.circuit) swapMuxWires(def.circuit);
    for (const draft of Object.values(drafts)) swapMuxWires(draft);
    if (sandbox) swapMuxWires(sandbox);
    if (library.MUX) renameMuxPins(library.MUX);
  }

  const predictions: Record<string, number> = {};
  if (isRecord(raw.predictions)) {
    for (const [id, choice] of Object.entries(raw.predictions)) {
      if (!RESERVED_KEYS.has(id) && isNumber(choice)) predictions[id] = Math.trunc(choice);
    }
  }

  const state: SaveState = {
    ...emptySave(),
    completed: done,
    assisted,
    solutionLoaded,
    library,
    drafts,
    sandbox,
    predictions,
  };
  if (isNumber(raw.savedAt)) state.savedAt = raw.savedAt;
  return { state, warnings };
}

/** Kompatible Kurzform ohne Warnungen (für Tests und ältere Aufrufer). */
export function migrate(raw: unknown): SaveState | null {
  return migrateWithWarnings(raw)?.state ?? null;
}

const MIRROR = 'logic-factory-save-mirror';
const MIRROR_BACKUP = 'logic-factory-save-mirror-backup';

/** Nach einem Lesefehler ist unklar, was in IndexedDB liegt: Vor dem nächsten Schreiben wird es gesichert. */
let idbReadFailed = false;

/** Synchron geschriebene Notfallkopie; rettet die letzten Änderungen auch bei pagehide. */
function writeMirror(state: SaveState): boolean {
  try {
    // Unlesbares nie überschreiben, ohne es vorher zu sichern. Scheitert die Sicherung, bleibt das Original stehen.
    const previous = localStorage.getItem(MIRROR);
    if (previous && !isReadable(readMirror())) localStorage.setItem(MIRROR_BACKUP, previous);
    localStorage.setItem(MIRROR, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function readMirror(): unknown {
  try {
    return parseStored(localStorage.getItem(MIRROR));
  } catch {
    return undefined;
  }
}

/** Liefert bei kaputtem JSON den Rohtext, damit er gesichert werden kann. */
function parseStored(raw: string | null): unknown {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

async function readIndexedDb(key: string): Promise<unknown> {
  let db: IDBDatabase | null = null;
  try {
    const database = await open();
    db = database;
    return await new Promise<unknown>((resolve, reject) => {
      const req = database.transaction(STORE).objectStore(STORE).get(key);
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
      idbValue = await readIndexedDb(KEY);
      idbHadValue = idbValue !== undefined;
    } catch (e) {
      idbReadFailed = true;
      console.warn('Spielstand konnte nicht aus IndexedDB geladen werden', e);
    }
  }
  const idb = idbHadValue ? migrateWithWarnings(idbValue) : null;
  const mirrorValue = readMirror();
  const mirror = migrateWithWarnings(mirrorValue);
  const unreadable = idbHadValue && !idb ? idbValue : mirrorValue !== undefined && !mirror ? mirrorValue : undefined;
  const extra = unreadable === undefined ? {} : { unreadable };
  if (idb && mirror) {
    // Beim Schließen liegt IndexedDB regelmäßig hinter der synchronen Notfallkopie zurück. Das ist der
    // Normalfall und kein Datenverlust, deshalb ohne Warnung.
    return (mirror.state.savedAt ?? 0) > (idb.state.savedAt ?? 0) ? mirror : idb;
  }
  if (idb) return { ...idb, ...extra };
  const warnings: string[] = [];
  if (unreadable !== undefined)
    warnings.push(
      t(
        'Der gespeicherte Spielstand hat ein unbekanntes Format. Er wird gesichert und nicht gelöscht.',
        'The saved game has an unknown format. It is backed up, not deleted.',
      ),
    );
  if (mirror) {
    return {
      state: mirror.state,
      warnings: [
        ...warnings,
        t('Der Spielstand wurde aus der Notfallkopie geladen.', 'The saved game was loaded from the emergency copy.'),
        ...mirror.warnings,
      ],
      ...extra,
    };
  }
  return { state: emptySave(), warnings, ...extra };
}

/** Früher gesicherter, unlesbarer Spielstand (falls vorhanden). */
export async function loadBackup(): Promise<unknown> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const value = await readIndexedDb(BACKUP_KEY);
      if (value !== undefined) return value;
    } catch {
      // weiter mit der Notfallkopie
    }
  }
  try {
    return parseStored(localStorage.getItem(MIRROR_BACKUP));
  } catch {
    return undefined;
  }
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
      const store = tx.objectStore(STORE);
      const current = store.get(KEY);
      current.onsuccess = () => {
        const value: unknown = current.result;
        if (value === undefined || (isReadable(value) && !idbReadFailed)) {
          store.put(stamped, KEY);
          return;
        }
        // Eine ältere Sicherung weicht auf einen eigenen Schlüssel aus, damit nichts verloren geht.
        const older = store.get(BACKUP_KEY);
        older.onsuccess = () => {
          if (older.result !== undefined) store.put(older.result, `${BACKUP_KEY}-${Date.now()}`);
          store.put(value, BACKUP_KEY);
          store.put(stamped, KEY);
        };
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    idbReadFailed = false;
    return true;
  } catch (e) {
    console.warn('Spielstand konnte nicht in IndexedDB gespeichert werden', e);
    return mirrored;
  } finally {
    db?.close();
  }
}

export function exportSave(state: unknown): void {
  const blob = new Blob([typeof state === 'string' ? state : JSON.stringify(state, null, 1)], {
    type: 'application/json',
  });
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
