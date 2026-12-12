import type { Circuit, Port } from '../engine/types';

export interface LevelIo {
  inputs: Port[];
  outputs: Port[];
}

export const inId = (name: string) => `in_${name}`;
export const outId = (name: string) => `out_${name}`;

/** Startschaltung einer Aufgabe: fest platzierte, beschriftete Ein- und Ausgänge. */
export function startCircuit(io: LevelIo): Circuit {
  const gap = io.inputs.length > 5 || io.outputs.length > 5 ? 64 : 90;
  const top = (n: number) => 260 - ((n - 1) * gap) / 2;
  return {
    nodes: [
      ...io.inputs.map((p, i) => ({
        id: inId(p.name),
        kind: 'INPUT' as const,
        label: p.name,
        width: p.width > 1 ? p.width : undefined,
        x: 40,
        y: Math.max(20, top(io.inputs.length)) + i * gap,
        fixed: true,
      })),
      ...io.outputs.map((p, i) => ({
        id: outId(p.name),
        kind: 'OUTPUT' as const,
        label: p.name,
        width: p.width > 1 ? p.width : undefined,
        x: p.width > 1 ? 640 : 680,
        y: Math.max(20, top(io.outputs.length)) + i * gap,
        fixed: true,
      })),
    ],
    wires: [],
  };
}

export interface SolutionBuilder {
  /** Fügt einen Baustein hinzu und gibt seine ID zurück. */
  add(type: string, x: number, y: number): string;
  /** Fügt eine Konstante hinzu (Ausgang: Pin 0) und gibt ihre ID zurück. */
  const(value: number, width: number, x: number, y: number): string;
  /** Leitung von Ausgang (from, fromPin) zu Eingang (to, toPin). Ein-/Ausgänge per Name: "in:A", "out:S". */
  wire(from: string, fromPin: number, to: string, toPin: number): void;
}

const resolve = (ref: string) =>
  ref.startsWith('in:') ? inId(ref.slice(3)) : ref.startsWith('out:') ? outId(ref.slice(4)) : ref;

export function buildSolution(io: LevelIo, build: (b: SolutionBuilder) => void): Circuit {
  const c = startCircuit(io);
  let n = 0;
  build({
    add(type, x, y) {
      const id = `s${++n}`;
      c.nodes.push({ id, kind: 'COMP', type, x, y });
      return id;
    },
    const(value, width, x, y) {
      const id = `s${++n}`;
      c.nodes.push({ id, kind: 'CONST', value, width: width > 1 ? width : undefined, x, y });
      return id;
    },
    wire(from, fromPin, to, toPin) {
      c.wires.push({
        id: `w${c.wires.length + 1}`,
        from: { node: resolve(from), pin: fromPin },
        to: { node: resolve(to), pin: toPin },
      });
    },
  });
  return c;
}
