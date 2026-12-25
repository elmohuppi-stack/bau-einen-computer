import { t } from '../i18n';
import { PRIMITIVES } from './primitives';
import { Simulation } from './simulate';
import { maskOf, type Circuit, type ComponentDef, type Library } from './types';

/**
 * Der Compiler löst die Hierarchie in ein flaches Netzwerk aus Gattern auf.
 *
 * Leitungen und Pins, die elektrisch verbunden sind, werden zu einem "Netz" zusammengefasst.
 * Über pinNet lässt sich für jeden Pin auf jeder Ebene (Pfad) der Signalwert nachschlagen –
 * so bleibt die innere Schaltung jedes Bausteins sichtbar (Transparenz-Prinzip).
 *
 * Abkürzung: Ein selbst gebauter, rein kombinatorischer Baustein mit höchstens 12 Eingangsbits
 * wird nicht mehr in seine Gatter zerlegt, sondern durch eine Tabelle ersetzt, die aus seiner
 * eigenen Schaltung berechnet wurde (alle Eingangskombinationen durchsimuliert). Das Verhalten
 * ist damit identisch, die Simulation aber um Größenordnungen schneller. Der Baustein, in den der
 * Spieler gerade hineinschaut (drill), wird immer vollständig zerlegt.
 */

export interface Gate {
  type: string;
  fn: (ins: number[]) => number[];
  ins: number[];
  outs: number[];
  /** Wiederverwendeter Puffer für die Eingangswerte. */
  buf: number[];
}

export interface Dff {
  d: number;
  clk: number;
  q: number;
}

export interface IoPin {
  nodeId: string;
  label: string;
  net: number;
  width: number;
}

export interface Step {
  gates: number[];
  /** true bei Rückkopplung (mehrere Gatter oder Selbstschleife). */
  cyclic: boolean;
}

export interface Compiled {
  netCount: number;
  gates: Gate[];
  dffs: Dff[];
  /** Berechnungsreihenfolge: Abhängigkeiten zuerst. */
  schedule: Step[];
  /** Pin-Schlüssel (siehe pinKey) -> Netz. */
  pinNet: Map<string, number>;
  inputs: IoPin[];
  outputs: IoPin[];
  errors: string[];
  /** Leitungen der obersten Ebene, die Anschlüsse unterschiedlicher Breite verbinden. */
  badWires: Set<string>;
}

/** Notfall-Ergebnis, wenn eine Schaltung gar nicht übersetzt werden kann (keine Exception im UI). */
export function failedCompiled(message: string): Compiled {
  return {
    netCount: 0,
    gates: [],
    dffs: [],
    schedule: [],
    pinNet: new Map(),
    inputs: [],
    outputs: [],
    errors: [message],
    badWires: new Set(),
  };
}

export interface CompileOptions {
  /** Kleine kombinatorische Bausteine durch Tabellen ersetzen (Standard: ja). */
  shortcut?: boolean;
  /** Pfad aus Knoten-IDs, entlang dem Bausteine vollständig zerlegt werden. */
  drill?: string[];
}

export function pinKey(path: string, node: string, dir: 'i' | 'o', pin: number): string {
  return `${path}${node}:${dir}${pin}`;
}

const MAX_DEPTH = 40;
const MAX_LUT_BITS = 12;

// ---------------------------------------------------------------------------------------------
// Tabellen-Abkürzung

interface Lut {
  inWidths: number[];
  tables: Uint16Array[];
}

const lutCache = new WeakMap<ComponentDef, Lut | null>();
const lutInProgress = new Set<ComponentDef>();

function lutOf(def: ComponentDef, lib: Library): Lut | null {
  if (lutCache.has(def)) return lutCache.get(def) ?? null;
  if (!def.circuit || lutInProgress.has(def)) return null;
  lutInProgress.add(def);
  try {
    const result = buildLut(def, lib);
    lutCache.set(def, result);
    return result;
  } finally {
    lutInProgress.delete(def);
  }
}

function buildLut(def: ComponentDef, lib: Library): Lut | null {
  const inWidths = def.inputs.map((p) => p.width);
  const totalIn = inWidths.reduce((a, b) => a + b, 0);
  if (totalIn > MAX_LUT_BITS || !def.inputNodes || !def.outputNodes || !def.circuit) return null;
  const c = compile(def.circuit, lib);
  if (c.errors.length || c.dffs.length || c.schedule.some((s) => s.cyclic)) return null;
  const ins = def.inputNodes.map((id) => c.inputs.find((i) => i.nodeId === id));
  const outs = def.outputNodes.map((id) => c.outputs.find((o) => o.nodeId === id));
  if (ins.some((i) => !i) || outs.some((o) => !o)) return null;

  const sim = new Simulation(c);
  const size = 1 << totalIn;
  const tables = def.outputs.map(() => new Uint16Array(size));
  for (let idx = 0; idx < size; idx++) {
    let off = 0;
    ins.forEach((p, i) => {
      sim.values[p!.net] = (idx >> off) & maskOf(inWidths[i]);
      off += inWidths[i];
    });
    sim.propagate();
    outs.forEach((o, k) => (tables[k][idx] = sim.values[o!.net]));
  }
  return { inWidths, tables };
}

// ---------------------------------------------------------------------------------------------

export function compile(circuit: Circuit, lib: Library, opts: CompileOptions = {}): Compiled {
  const useShortcut = opts.shortcut !== false;
  const drillPrefixes = new Set<string>();
  {
    let p = '';
    for (const id of opts.drill ?? []) {
      p += `${id}/`;
      drillPrefixes.add(p);
    }
  }

  const keyIndex = new Map<string, number>();
  const parent: number[] = [];
  const width = new Map<string, number>();
  const errors: string[] = [];
  const badWires = new Set<string>();

  const idx = (key: string, w?: number): number => {
    let i = keyIndex.get(key);
    if (i === undefined) {
      i = parent.length;
      parent.push(i);
      keyIndex.set(key, i);
    }
    if (w !== undefined) width.set(key, w);
    return i;
  };
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const link = (a: string, b: string): boolean => {
    const wa = width.get(a);
    const wb = width.get(b);
    if (wa !== undefined && wb !== undefined && wa !== wb) return false;
    const ra = find(idx(a));
    const rb = find(idx(b));
    if (ra !== rb) parent[ra] = rb;
    return true;
  };
  const addError = (msg: string) => {
    if (!errors.includes(msg)) errors.push(msg);
  };

  interface RawGate {
    type: string;
    fn: (ins: number[]) => number[];
    ins: string[];
    outs: string[];
  }
  const rawGates: RawGate[] = [];
  const rawDffs: { d: string; clk: string; q: string }[] = [];
  /** Schlüssel von Pins, die ein Netz treiben (zum Erkennen von Kurzschlüssen). */
  const drivers: string[] = [];

  const walk = (c: Circuit, path: string, stack: string[]) => {
    if (stack.length > MAX_DEPTH) {
      addError(
        t('Schaltung ist zu tief verschachtelt (Rekursion?).', 'The circuit is nested too deeply (recursion?).'),
      );
      return;
    }
    for (const n of c.nodes) {
      if (n.kind === 'INPUT') {
        const k = pinKey(path, n.id, 'o', 0);
        idx(k, n.width ?? 1);
        if (path === '') drivers.push(k);
      } else if (n.kind === 'OUTPUT') {
        idx(pinKey(path, n.id, 'i', 0), n.width ?? 1);
      } else if (n.kind === 'CONST') {
        const k = pinKey(path, n.id, 'o', 0);
        const w = n.width ?? 1;
        idx(k, w);
        const val = (n.value ?? 0) & maskOf(w);
        rawGates.push({ type: 'CONST', fn: () => [val], ins: [], outs: [k] });
        drivers.push(k);
      } else {
        const type = n.type ?? '?';
        const def = type in PRIMITIVES ? PRIMITIVES[type].def : lib[type];
        if (!def) {
          addError(t(`Unbekannter Baustein „${type}“.`, `Unknown part “${type}”.`));
          continue;
        }
        const insK = def.inputs.map((p, i) => {
          const k = pinKey(path, n.id, 'i', i);
          idx(k, p.width);
          return k;
        });
        const outsK = def.outputs.map((p, i) => {
          const k = pinKey(path, n.id, 'o', i);
          idx(k, p.width);
          return k;
        });

        const prim = PRIMITIVES[type];
        // Ein Grundbaustein mit Innenleben (NAND aus Relais) wird nur beim Hineinschauen zerlegt.
        const expandPrimitive = !!prim && !!prim.def.circuit && drillPrefixes.has(`${path}${n.id}/`);
        if (prim && !expandPrimitive) {
          if (prim.def.sequential) {
            rawDffs.push({ d: insK[0], clk: insK[1], q: outsK[0] });
          } else {
            rawGates.push({ type, fn: prim.fn!, ins: insK, outs: outsK });
          }
          drivers.push(...outsK);
          continue;
        }
        if (!def.circuit) {
          addError(t(`Baustein „${def.name}“ hat keine Schaltung.`, `Part “${def.name}” has no circuit.`));
          continue;
        }
        if (stack.includes(type)) {
          addError(t(`Baustein „${def.name}“ enthält sich selbst.`, `Part “${def.name}” contains itself.`));
          continue;
        }

        const inner = `${path}${n.id}/`;
        const lut = useShortcut && !drillPrefixes.has(inner) ? lutOf(def, lib) : null;
        if (lut) {
          rawGates.push({
            type,
            fn: (vals) => {
              let i = 0;
              let off = 0;
              for (let p = 0; p < vals.length; p++) {
                i |= vals[p] << off;
                off += lut.inWidths[p];
              }
              return lut.tables.map((t) => t[i]);
            },
            ins: insK,
            outs: outsK,
          });
          drivers.push(...outsK);
          continue;
        }

        def.inputs.forEach((_, i) => {
          const innerNode = def.inputNodes?.[i];
          if (innerNode && !link(insK[i], pinKey(inner, innerNode, 'o', 0)))
            addError(t(`Baustein „${def.name}“ ist inkonsistent.`, `Part “${def.name}” is inconsistent.`));
        });
        def.outputs.forEach((_, i) => {
          const innerNode = def.outputNodes?.[i];
          if (innerNode && !link(outsK[i], pinKey(inner, innerNode, 'i', 0)))
            addError(t(`Baustein „${def.name}“ ist inkonsistent.`, `Part “${def.name}” is inconsistent.`));
        });
        walk(def.circuit, inner, [...stack, type]);
      }
    }
    for (const w of c.wires) {
      const a = pinKey(path, w.from.node, 'o', w.from.pin);
      const b = pinKey(path, w.to.node, 'i', w.to.pin);
      if (!keyIndex.has(a) || !keyIndex.has(b)) continue; // Leitung zu einem unbekannten Baustein
      if (!link(a, b)) {
        if (path === '') {
          badWires.add(w.id);
          addError(
            t(
              `Eine Leitung verbindet ${width.get(a)} Bit mit ${width.get(b)} Bit. Dazu brauchst du einen Teiler oder Bündler.`,
              `A wire connects ${width.get(a)} bits to ${width.get(b)} bits. You need a splitter or merger for that.`,
            ),
          );
        } else {
          addError(
            t('Ein Baustein enthält eine Leitung mit falscher Breite.', 'A part contains a wire of the wrong width.'),
          );
        }
      }
    }
  };

  walk(circuit, '', []);

  // Netze kompakt durchnummerieren.
  const rootToNet = new Map<number, number>();
  const netOf = (key: string): number => {
    const r = find(idx(key));
    let n = rootToNet.get(r);
    if (n === undefined) {
      n = rootToNet.size;
      rootToNet.set(r, n);
    }
    return n;
  };
  const pinNet = new Map<string, number>();
  for (const key of keyIndex.keys()) pinNet.set(key, netOf(key));

  const gates: Gate[] = rawGates.map((g) => {
    const ins = g.ins.map(netOf);
    return { type: g.type, fn: g.fn, ins, outs: g.outs.map(netOf), buf: Array.from({ length: ins.length }, () => 0) };
  });
  const dffs: Dff[] = rawDffs.map((f) => ({ d: netOf(f.d), clk: netOf(f.clk), q: netOf(f.q) }));
  const netCount = rootToNet.size;

  // Kurzschluss: mehrere Treiber auf demselben Netz
  const driverCount = new Map<number, number>();
  for (const k of drivers) {
    const n = pinNet.get(k)!;
    driverCount.set(n, (driverCount.get(n) ?? 0) + 1);
  }
  if ([...driverCount.values()].some((c) => c > 1)) {
    addError(
      t('Zwei Ausgänge treiben dieselbe Leitung (Kurzschluss).', 'Two outputs drive the same wire (short circuit).'),
    );
  }

  const driverOf = new Int32Array(netCount).fill(-1);
  gates.forEach((g, gi) => g.outs.forEach((n) => (driverOf[n] = gi)));
  const schedule = scheduleGates(gates, driverOf);

  const ioPins = (kind: 'INPUT' | 'OUTPUT'): IoPin[] =>
    circuit.nodes
      .filter((n) => n.kind === kind)
      .map((n) => ({
        nodeId: n.id,
        label: n.label ?? n.id,
        net: pinNet.get(pinKey('', n.id, kind === 'INPUT' ? 'o' : 'i', 0))!,
        width: n.width ?? 1,
      }));

  return {
    netCount,
    gates,
    dffs,
    schedule,
    pinNet,
    inputs: ioPins('INPUT'),
    outputs: ioPins('OUTPUT'),
    errors,
    badWires,
  };
}

/**
 * Zerlegt den Gatter-Graphen in starke Zusammenhangskomponenten (Tarjan, iterativ) und ordnet sie
 * so, dass jedes Gatter nach den Gattern kommt, von denen es abhängt.
 */
function scheduleGates(gates: Gate[], driverOf: Int32Array): Step[] {
  const N = gates.length;
  const adj: number[][] = Array.from({ length: N }, () => []);
  gates.forEach((g, gi) => {
    for (const n of g.ins) {
      const h = driverOf[n];
      if (h >= 0) adj[h].push(gi);
    }
  });

  const index = new Int32Array(N).fill(-1);
  const low = new Int32Array(N);
  const onStack = new Uint8Array(N);
  const stack: number[] = [];
  const sccs: number[][] = [];
  let counter = 0;
  const work: [number, number][] = [];

  for (let s = 0; s < N; s++) {
    if (index[s] !== -1) continue;
    work.push([s, 0]);
    while (work.length) {
      const top = work[work.length - 1];
      const v = top[0];
      if (index[v] === -1) {
        index[v] = low[v] = counter++;
        stack.push(v);
        onStack[v] = 1;
      }
      if (top[1] < adj[v].length) {
        const w = adj[v][top[1]++];
        if (index[w] === -1) work.push([w, 0]);
        else if (onStack[w]) low[v] = Math.min(low[v], index[w]);
      } else {
        work.pop();
        if (work.length) {
          const p = work[work.length - 1][0];
          low[p] = Math.min(low[p], low[v]);
        }
        if (low[v] === index[v]) {
          const comp: number[] = [];
          let w: number;
          do {
            w = stack.pop()!;
            onStack[w] = 0;
            comp.push(w);
          } while (w !== v);
          sccs.push(comp);
        }
      }
    }
  }

  // Tarjan liefert die Komponenten in umgekehrter Abhängigkeitsreihenfolge.
  return sccs.reverse().map((comp) => ({
    gates: comp,
    cyclic: comp.length > 1 || gates[comp[0]].ins.some((n) => gates[comp[0]].outs.includes(n)),
  }));
}

// ---------------------------------------------------------------------------------------------

/** Je Bibliothek, weil die Zahl auch von den verwendeten Bausteinen abhängt (z. B. nach einem sparsameren XOR). */
const countCache = new WeakMap<Library, Map<ComponentDef, number>>();

/** Zählt die NAND-Gatter, aus denen ein Baustein letztlich besteht (ohne Abkürzungen). */
export function countGates(type: string, lib: Library): number {
  if (type === 'NAND') return 1;
  const def = lib[type];
  if (!def?.circuit) return 0;
  let counts = countCache.get(lib);
  if (!counts) countCache.set(lib, (counts = new Map()));
  const cached = counts.get(def);
  if (cached !== undefined) return cached;
  const c: Circuit = { nodes: [{ id: 'x', kind: 'COMP', type, x: 0, y: 0 }], wires: [] };
  const n = compile(c, lib, { shortcut: false }).gates.filter((g) => g.type === 'NAND').length;
  counts.set(def, n);
  return n;
}

/** „12 NAND-Gattern und 4 Flip-Flops“: woraus ein Baustein besteht. */
export function describeParts(type: string, lib: Library): string {
  const nand = countGates(type, lib);
  const c: Circuit = { nodes: [{ id: 'x', kind: 'COMP', type, x: 0, y: 0 }], wires: [] };
  const ff = compile(c, lib, { shortcut: false }).dffs.length;
  const gates = t(`${nand} NAND-Gattern`, `${nand} NAND gates`);
  if (!ff) return gates;
  const flops = ff === 1 ? t('1 Flip-Flop', '1 flip-flop') : t(`${ff} Flip-Flops`, `${ff} flip-flops`);
  return nand ? `${gates} ${t('und', 'and')} ${flops}` : flops;
}
