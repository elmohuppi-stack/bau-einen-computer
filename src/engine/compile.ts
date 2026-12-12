import { PRIMITIVES } from './primitives';
import type { Circuit, Library } from './types';

/**
 * Der Compiler löst die Hierarchie auf: Jeder selbst gebaute Baustein wird bis auf
 * seine NAND-Gatter zerlegt. Leitungen und Pins, die elektrisch verbunden sind,
 * werden zu einem "Netz" zusammengefasst. Über pinNet lässt sich für jeden Pin auf
 * jeder Ebene (Pfad) der aktuelle Signalwert nachschlagen – so bleibt die
 * innere Schaltung jedes Bausteins sichtbar (Transparenz-Prinzip).
 */

export interface Gate {
  type: string;
  fn: (ins: number[]) => number[];
  ins: number[];
  outs: number[];
}

export interface IoPin {
  nodeId: string;
  label: string;
  net: number;
}

export interface Compiled {
  netCount: number;
  gates: Gate[];
  /** Netz -> Indizes der Gatter, die dieses Netz lesen. */
  fanout: number[][];
  /** Pin-Schlüssel (siehe pinKey) -> Netz. */
  pinNet: Map<string, number>;
  inputs: IoPin[];
  outputs: IoPin[];
  errors: string[];
}

export function pinKey(path: string, node: string, dir: 'i' | 'o', pin: number): string {
  return `${path}${node}:${dir}${pin}`;
}

const MAX_DEPTH = 40;

export function compile(circuit: Circuit, lib: Library): Compiled {
  const keyIndex = new Map<string, number>();
  const parent: number[] = [];
  const errors: string[] = [];

  const idx = (key: string): number => {
    let i = keyIndex.get(key);
    if (i === undefined) {
      i = parent.length;
      parent.push(i);
      keyIndex.set(key, i);
    }
    return i;
  };
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const union = (a: string, b: string) => {
    const ra = find(idx(a));
    const rb = find(idx(b));
    if (ra !== rb) parent[ra] = rb;
  };

  interface RawGate {
    type: string;
    fn: (ins: number[]) => number[];
    ins: string[];
    outs: string[];
  }
  const rawGates: RawGate[] = [];

  const walk = (c: Circuit, path: string, stack: string[]) => {
    if (stack.length > MAX_DEPTH) {
      errors.push('Schaltung ist zu tief verschachtelt (Rekursion?).');
      return;
    }
    for (const n of c.nodes) {
      if (n.kind === 'INPUT') idx(pinKey(path, n.id, 'o', 0));
      else if (n.kind === 'OUTPUT') idx(pinKey(path, n.id, 'i', 0));
      else {
        const type = n.type ?? '?';
        const prim = PRIMITIVES[type];
        if (prim) {
          rawGates.push({
            type,
            fn: prim.fn,
            ins: prim.def.inputs.map((_, i) => pinKey(path, n.id, 'i', i)),
            outs: prim.def.outputs.map((_, i) => pinKey(path, n.id, 'o', i)),
          });
          rawGates[rawGates.length - 1].ins.forEach(idx);
          rawGates[rawGates.length - 1].outs.forEach(idx);
          continue;
        }
        const def = lib[type];
        if (!def || !def.circuit) {
          errors.push(`Unbekannter Baustein „${type}“.`);
          continue;
        }
        if (stack.includes(type)) {
          errors.push(`Baustein „${def.name}“ enthält sich selbst.`);
          continue;
        }
        const inner = `${path}${n.id}/`;
        def.inputs.forEach((_, i) => {
          const outer = pinKey(path, n.id, 'i', i);
          idx(outer);
          const innerNode = def.inputNodes?.[i];
          if (innerNode) union(outer, pinKey(inner, innerNode, 'o', 0));
        });
        def.outputs.forEach((_, i) => {
          const outer = pinKey(path, n.id, 'o', i);
          idx(outer);
          const innerNode = def.outputNodes?.[i];
          if (innerNode) union(outer, pinKey(inner, innerNode, 'i', 0));
        });
        walk(def.circuit, inner, [...stack, type]);
      }
    }
    for (const w of c.wires) {
      union(pinKey(path, w.from.node, 'o', w.from.pin), pinKey(path, w.to.node, 'i', w.to.pin));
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
  for (const key of [...keyIndex.keys()]) pinNet.set(key, netOf(key));

  const gates: Gate[] = rawGates.map((g) => ({
    type: g.type,
    fn: g.fn,
    ins: g.ins.map(netOf),
    outs: g.outs.map(netOf),
  }));

  const netCount = rootToNet.size;
  const fanout: number[][] = Array.from({ length: netCount }, () => []);
  gates.forEach((g, gi) => {
    for (const n of g.ins) if (!fanout[n].includes(gi)) fanout[n].push(gi);
  });

  const sortByPos = (kind: 'INPUT' | 'OUTPUT') =>
    circuit.nodes.filter((n) => n.kind === kind).sort((a, b) => a.y - b.y || a.x - b.x);

  const inputs = sortByPos('INPUT').map((n) => ({
    nodeId: n.id,
    label: n.label ?? n.id,
    net: pinNet.get(pinKey('', n.id, 'o', 0))!,
  }));
  const outputs = sortByPos('OUTPUT').map((n) => ({
    nodeId: n.id,
    label: n.label ?? n.id,
    net: pinNet.get(pinKey('', n.id, 'i', 0))!,
  }));

  return { netCount, gates, fanout, pinNet, inputs, outputs, errors };
}

/** Zählt die NAND-Gatter, aus denen ein Baustein letztlich besteht. */
export function countGates(type: string, lib: Library): number {
  if (PRIMITIVES[type]) return 1;
  const def = lib[type];
  if (!def?.circuit) return 0;
  const c: Circuit = {
    nodes: [{ id: 'x', kind: 'COMP', type, x: 0, y: 0 }],
    wires: [],
  };
  return compile(c, lib).gates.length;
}
