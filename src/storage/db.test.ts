import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptySave, isCircuit, loadBackup, loadSave, migrate, migrateWithWarnings, writeSave } from './db';

const validCircuit = () => ({
  nodes: [
    { id: 'in_a', kind: 'INPUT', label: 'a', x: 0, y: 0 },
    { id: 'out_o', kind: 'OUTPUT', label: 'o', x: 100, y: 0 },
  ],
  wires: [{ id: 'w1', from: { node: 'in_a', pin: 0 }, to: { node: 'out_o', pin: 0 } }],
});

const validDef = (over: Record<string, unknown> = {}) => ({
  id: 'TEST',
  name: 'Test',
  inputs: [{ name: 'a', width: 1 }],
  outputs: [{ name: 'o', width: 1 }],
  circuit: validCircuit(),
  inputNodes: ['in_a'],
  outputNodes: ['out_o'],
  ...over,
});

describe('Spielstand-Migration und -Validierung', () => {
  it('erkennt die grobe Form einer Schaltung', () => {
    expect(isCircuit(validCircuit())).toBe(true);
    expect(isCircuit({})).toBe(false);
    expect(isCircuit({ nodes: [], wires: 'kaputt' })).toBe(false);
    expect(isCircuit(null)).toBe(false);
  });

  it('lädt einen gültigen v2-Spielstand ohne Warnungen', () => {
    const result = migrateWithWarnings({
      version: 2,
      completed: ['light'],
      assisted: ['and'],
      library: { TEST: validDef() },
      drafts: { light: validCircuit() },
      sandbox: validCircuit(),
    });
    expect(result).not.toBeNull();
    expect(result!.warnings).toEqual([]);
    expect(result!.state.completed).toEqual(['light']);
    expect(result!.state.assisted).toEqual(['and']);
    expect(result!.state.library.TEST.inputNodes).toEqual(['in_a']);
    expect(result!.state.library.TEST.outputNodes).toEqual(['out_o']);
    expect(result!.state.drafts.light.nodes).toHaveLength(2);
    expect(result!.state.sandbox?.wires).toHaveLength(1);
  });

  it('migriert v1: String-Anschlüsse, alter ADD4 und add4-Draft werden entfernt', () => {
    const result = migrateWithWarnings({
      version: 1,
      completed: ['add4', 'light'],
      library: {
        ADD4: validDef({ id: 'ADD4' }),
        TEST: validDef({ inputs: ['a'], outputs: ['o'], inputNodes: undefined, outputNodes: undefined }),
      },
      drafts: { add4: validCircuit() },
    });
    expect(result).not.toBeNull();
    expect(result!.state.completed).toEqual(['light']);
    expect(result!.state.library.ADD4).toBeUndefined();
    expect(result!.state.drafts.add4).toBeUndefined();
    expect(result!.state.library.TEST.inputs).toEqual([{ name: 'a', width: 1 }]);
    expect(result!.state.library.TEST.inputNodes).toEqual(['in_a']);
    expect(result!.state.library.TEST.outputNodes).toEqual(['out_o']);
  });

  it('verwirft beschädigte Drafts und Sandbox mit Warnung statt zu crashen', () => {
    const result = migrateWithWarnings({ version: 2, drafts: { light: {} }, sandbox: {} });
    expect(result).not.toBeNull();
    expect(result!.state.drafts).toEqual({});
    expect(result!.state.sandbox).toBeNull();
    const text = result!.warnings.join(' ');
    expect(text).toContain('Zwischenstand zu „light“');
    expect(text).toContain('Freie Werkstatt');
  });

  it('verwirft beschädigte Bibliotheks-Bausteine, behält gültige', () => {
    const result = migrateWithWarnings({
      version: 2,
      library: { BROKEN: { name: 'Kaputt' }, OK: validDef() },
    });
    expect(result).not.toBeNull();
    expect(result!.state.library.BROKEN).toBeUndefined();
    expect(result!.state.library.OK).toBeDefined();
    expect(result!.warnings.join(' ')).toContain('BROKEN');
  });

  it('begrenzt zu breite Busse auf MAX_WIDTH und warnt', () => {
    const result = migrateWithWarnings({
      version: 2,
      drafts: {
        light: {
          nodes: [{ id: 'a', kind: 'INPUT', label: 'a', x: 0, y: 0, width: 99 }],
          wires: [],
        },
      },
    });
    expect(result).not.toBeNull();
    expect(result!.state.drafts.light.nodes[0].width).toBe(16);
    expect(result!.warnings.join(' ')).toContain('16 Bit');
  });

  it('entfernt Leitungen zu nicht existierenden Knoten', () => {
    const result = migrateWithWarnings({
      version: 2,
      drafts: {
        light: {
          nodes: [{ id: 'a', kind: 'INPUT', label: 'a', x: 0, y: 0 }],
          wires: [{ id: 'w', from: { node: 'a', pin: 0 }, to: { node: 'fehlt', pin: 0 } }],
        },
      },
    });
    expect(result).not.toBeNull();
    expect(result!.state.drafts.light.wires).toEqual([]);
    expect(result!.warnings.join(' ')).toContain('Leitungen');
  });

  it('entfernt ungültige Knoten und doppelte IDs', () => {
    const result = migrateWithWarnings({
      version: 2,
      drafts: {
        light: {
          nodes: [
            { id: 'a', kind: 'INPUT', label: 'a', x: 0, y: 0 },
            { id: 'a', kind: 'INPUT', label: 'doppelt', x: 0, y: 0 },
            { id: 'x', kind: 'QUATSCH', x: 0, y: 0 },
          ],
          wires: [],
        },
      },
    });
    expect(result).not.toBeNull();
    expect(result!.state.drafts.light.nodes).toHaveLength(1);
    expect(result!.warnings.join(' ')).toContain('2 ungültige Knoten');
  });

  it('ergänzt eine fehlende Schnittstelle aus der inneren Schaltung', () => {
    const result = migrateWithWarnings({
      version: 2,
      library: { TEST: validDef({ inputNodes: undefined, outputNodes: undefined }) },
    });
    expect(result).not.toBeNull();
    expect(result!.state.library.TEST.inputNodes).toEqual(['in_a']);
    expect(result!.state.library.TEST.outputNodes).toEqual(['out_o']);
  });

  it('verwirft Bausteine, deren Schnittstelle nicht zur Schaltung passt', () => {
    const result = migrateWithWarnings({
      version: 2,
      library: {
        TEST: validDef({
          inputs: [
            { name: 'a', width: 1 },
            { name: 'b', width: 1 },
          ],
        }),
      },
    });
    expect(result).not.toBeNull();
    expect(result!.state.library.TEST).toBeUndefined();
    expect(result!.warnings.join(' ')).toContain('unvollständige Schnittstelle');
  });

  it('schreibt und liest eine Notfallkopie auch ohne IndexedDB', async () => {
    const map = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
      removeItem: (key: string) => map.delete(key),
      clear: () => map.clear(),
      key: () => null,
      length: 0,
    });
    const state = { ...emptySave(), completed: ['light'] };
    await expect(writeSave(state)).resolves.toBe(true);
    const stored = JSON.parse(map.get('logic-factory-save-mirror')!) as { savedAt?: number; completed: string[] };
    expect(typeof stored.savedAt).toBe('number');
    expect(stored.completed).toEqual(['light']);
    const loaded = await loadSave();
    expect(loaded.state.completed).toEqual(['light']);
    expect(loaded.state.savedAt).toBe(stored.savedAt);
    expect(loaded.warnings.join(' ')).toContain('Notfallkopie');
  });

  /** Stellt IndexedDB (nur lesend) und die Notfallkopie mit festen Inhalten bereit. */
  const stubStores = (idbValue: unknown, mirrorValue: unknown) => {
    const request = (result: unknown) => {
      const req = { result, onsuccess: null as (() => void) | null };
      queueMicrotask(() => req.onsuccess?.());
      return req;
    };
    const db = { transaction: () => ({ objectStore: () => ({ get: () => request(idbValue) }) }), close: () => {} };
    vi.stubGlobal('indexedDB', { open: () => request(db) });
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(mirrorValue) });
  };

  it('nimmt beim Laden den neueren Stand und warnt nicht, wenn das die Notfallkopie ist', async () => {
    const older = { ...emptySave(), completed: ['light'], savedAt: 1 };
    const newer = { ...emptySave(), completed: ['light', 'series'], savedAt: 2 };
    stubStores(older, newer);
    expect(await loadSave()).toEqual({ state: newer, warnings: [] });
    stubStores(newer, older);
    expect(await loadSave()).toEqual({ state: newer, warnings: [] });
  });

  it('meldet Schäden in der neueren Notfallkopie weiterhin', async () => {
    stubStores({ ...emptySave(), savedAt: 1 }, { ...emptySave(), drafts: { light: {} }, savedAt: 2 });
    expect((await loadSave()).warnings.join(' ')).toContain('Zwischenstand zu „light“');
  });

  it('meldet einen Fehlschlag, wenn weder IndexedDB noch Notfallkopie schreiben', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('voll');
      },
      removeItem: () => {},
      clear: () => {},
      key: () => null,
      length: 0,
    });
    await expect(writeSave(emptySave())).resolves.toBe(false);
  });

  it('sichert eine unlesbare Notfallkopie, bevor sie überschrieben wird', async () => {
    const future = JSON.stringify({ version: 4, completed: ['light'] });
    for (const raw of [future, '{kaputt']) {
      const map = new Map([['logic-factory-save-mirror', raw]]);
      vi.stubGlobal('localStorage', {
        getItem: (key: string) => map.get(key) ?? null,
        setItem: (key: string, value: string) => map.set(key, value),
      });
      const loaded = await loadSave();
      expect(loaded.unreadable).toBeDefined();
      expect(loaded.warnings.join(' ')).toContain('gesichert');
      await writeSave(loaded.state);
      await writeSave(loaded.state);
      expect(map.get('logic-factory-save-mirror-backup')).toBe(raw);
      expect(await loadBackup()).toEqual(raw === future ? JSON.parse(future) : raw);
    }
  });

  it('behandelt den Zwischenstand alter „mit Lösung“-Aufgaben als geladene Lösung', () => {
    const state = migrate({ version: 2, assisted: ['not', 'and'], drafts: { not: validCircuit() } })!;
    expect(state.solutionLoaded).toEqual(['not']);
    expect(migrate({ ...state, solutionLoaded: [] })!.solutionLoaded).toEqual([]);
  });

  it('ignoriert reservierte Objekt-Schlüssel aus importierten Daten', () => {
    const raw = JSON.parse(
      '{"version":2,"library":{"__proto__":{"name":"x","inputs":[],"outputs":[]}},"drafts":{"constructor":{}}}',
    );
    const result = migrateWithWarnings(raw);
    expect(result).not.toBeNull();
    expect(Object.keys(result!.state.library)).toEqual([]);
    expect(Object.keys(result!.state.drafts)).toEqual([]);
    expect(result!.warnings.join(' ')).toContain('reserviert');
  });

  it('lehnt unbekannte Versionen und Nicht-Objekte ab', () => {
    expect(migrateWithWarnings({ version: 99 })).toBeNull();
    expect(migrateWithWarnings(null)).toBeNull();
    expect(migrateWithWarnings('kaputt')).toBeNull();
    expect(migrate({ version: 2 })).toEqual({
      version: 3,
      completed: [],
      assisted: [],
      solutionLoaded: [],
      library: {},
      drafts: {},
      sandbox: null,
      predictions: {},
    });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});
