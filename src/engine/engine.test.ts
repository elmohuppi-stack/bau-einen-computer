import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels/levels';
import { defFromLevel } from '../levels/progress';
import { compile, countGates, pinKey } from './compile';
import { PRIMITIVE_DEFS } from './primitives';
import { evaluate } from './simulate';
import type { Circuit, Library } from './types';
import { runTests } from './validate';

function libraryFromSolutions(): Library {
  const lib: Library = { ...PRIMITIVE_DEFS };
  for (const l of LEVELS) if (l.produces) lib[l.produces.id] = defFromLevel(l, l.solution);
  return lib;
}

describe('Lernpfad', () => {
  it('jede Musterlösung besteht ihre Tests, aufbauend auf den vorherigen Bausteinen', () => {
    const lib: Library = { ...PRIMITIVE_DEFS };
    for (const level of LEVELS) {
      for (const n of level.solution.nodes) {
        if (n.kind === 'COMP') {
          expect(level.palette, `${level.id} nutzt ${n.type}`).toContain(n.type);
          expect(lib[n.type!], `${n.type} existiert vor ${level.id}`).toBeDefined();
        }
      }
      const c = compile(level.solution, lib);
      expect(c.errors).toEqual([]);
      const report = runTests(c, level.inputs, level.outputs, level.fn);
      expect(report.passed, level.id).toBe(true);
      if (level.produces) lib[level.produces.id] = defFromLevel(level, level.solution);
    }
  });

  it('eine falsche Schaltung fällt durch', () => {
    const lib = libraryFromSolutions();
    const xor = LEVELS.find((l) => l.id === 'xor')!;
    const wrong: Circuit = { ...xor.solution, wires: xor.solution.wires.slice(0, -1) };
    const report = runTests(compile(wrong, lib), xor.inputs, xor.outputs, xor.fn);
    expect(report.passed).toBe(false);
  });

  it('alles besteht letztlich aus NAND-Gattern', () => {
    const lib = libraryFromSolutions();
    expect(countGates('NOT', lib)).toBe(1);
    expect(countGates('AND', lib)).toBe(2);
    expect(countGates('OR', lib)).toBe(3);
    expect(countGates('XOR', lib)).toBe(6);
    expect(countGates('HA', lib)).toBe(8);
    expect(countGates('FA', lib)).toBe(19);
    expect(countGates('ADD4', lib)).toBe(76);
  });
});

describe('Simulation', () => {
  it('liefert die inneren Signale verschachtelter Bausteine', () => {
    const lib = libraryFromSolutions();
    const c: Circuit = {
      nodes: [
        { id: 'a', kind: 'INPUT', label: 'a', x: 0, y: 0 },
        { id: 'b', kind: 'INPUT', label: 'b', x: 0, y: 50 },
        { id: 'h', kind: 'COMP', type: 'HA', x: 100, y: 0 },
        { id: 's', kind: 'OUTPUT', label: 's', x: 200, y: 0 },
      ],
      wires: [
        { id: 'w1', from: { node: 'a', pin: 0 }, to: { node: 'h', pin: 0 } },
        { id: 'w2', from: { node: 'b', pin: 0 }, to: { node: 'h', pin: 1 } },
        { id: 'w3', from: { node: 'h', pin: 0 }, to: { node: 's', pin: 0 } },
      ],
    };
    const comp = compile(c, lib);
    const res = evaluate(comp, new Map([['a', 1], ['b', 1]]));
    const v = (k: string) => res.values[comp.pinNet.get(k)!];
    expect(v(pinKey('', 's', 'i', 0))).toBe(0);
    // Im Halbaddierer: carry-Ausgang des inneren AND ist 1
    const innerAnd = lib.HA.circuit!.nodes.find((n) => n.type === 'AND')!;
    expect(v(pinKey('h/', innerAnd.id, 'o', 0))).toBe(1);
  });

  it('erkennt Schaltungen, die nicht zur Ruhe kommen', () => {
    const c: Circuit = {
      nodes: [{ id: 'n', kind: 'COMP', type: 'NAND', x: 0, y: 0 }],
      wires: [
        { id: 'w1', from: { node: 'n', pin: 0 }, to: { node: 'n', pin: 0 } },
        { id: 'w2', from: { node: 'n', pin: 0 }, to: { node: 'n', pin: 1 } },
      ],
    };
    expect(evaluate(compile(c, PRIMITIVE_DEFS), new Map()).stable).toBe(false);
  });

  it('hält den Zustand eines SR-Latch aus zwei NAND', () => {
    const c: Circuit = {
      nodes: [
        { id: 's', kind: 'INPUT', label: 's', x: 0, y: 0 },
        { id: 'r', kind: 'INPUT', label: 'r', x: 0, y: 50 },
        { id: 'n1', kind: 'COMP', type: 'NAND', x: 100, y: 0 },
        { id: 'n2', kind: 'COMP', type: 'NAND', x: 100, y: 50 },
        { id: 'q', kind: 'OUTPUT', label: 'q', x: 200, y: 0 },
      ],
      wires: [
        { id: 'w1', from: { node: 's', pin: 0 }, to: { node: 'n1', pin: 0 } },
        { id: 'w2', from: { node: 'n2', pin: 0 }, to: { node: 'n1', pin: 1 } },
        { id: 'w3', from: { node: 'r', pin: 0 }, to: { node: 'n2', pin: 1 } },
        { id: 'w4', from: { node: 'n1', pin: 0 }, to: { node: 'n2', pin: 0 } },
        { id: 'w5', from: { node: 'n1', pin: 0 }, to: { node: 'q', pin: 0 } },
      ],
    };
    const comp = compile(c, PRIMITIVE_DEFS);
    const q = comp.outputs[0].net;
    // aktiv-low: s=0 setzt, r=0 setzt zurück, beide 1 = halten
    let r = evaluate(comp, new Map([['s', 0], ['r', 1]]));
    expect(r.values[q]).toBe(1);
    r = evaluate(comp, new Map([['s', 1], ['r', 1]]), r.values);
    expect(r.values[q]).toBe(1);
    r = evaluate(comp, new Map([['s', 1], ['r', 0]]), r.values);
    expect(r.values[q]).toBe(0);
    r = evaluate(comp, new Map([['s', 1], ['r', 1]]), r.values);
    expect(r.values[q]).toBe(0);
  });
});
