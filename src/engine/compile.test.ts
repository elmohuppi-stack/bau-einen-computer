import { describe, expect, it } from 'vitest';
import { compile, pinKey } from './compile';
import { Simulation } from './simulate';
import { fullLib, run } from './testHelpers';
import type { Circuit } from './types';

describe('Abkürzung kleiner Bausteine', () => {
  it('liefert dasselbe wie die vollständige Zerlegung (16-Bit-Addierer)', () => {
    const lib = fullLib();
    const c: Circuit = {
      nodes: [
        { id: 'a', kind: 'INPUT', label: 'a', width: 16, x: 0, y: 0 },
        { id: 'b', kind: 'INPUT', label: 'b', width: 16, x: 0, y: 50 },
        { id: 'ci', kind: 'INPUT', label: 'ci', x: 0, y: 100 },
        { id: 'add', kind: 'COMP', type: 'ADD16', x: 100, y: 0 },
        { id: 's', kind: 'OUTPUT', label: 's', width: 16, x: 300, y: 0 },
        { id: 'co', kind: 'OUTPUT', label: 'co', x: 300, y: 50 },
      ],
      wires: [
        { id: '1', from: { node: 'a', pin: 0 }, to: { node: 'add', pin: 0 } },
        { id: '2', from: { node: 'b', pin: 0 }, to: { node: 'add', pin: 1 } },
        { id: '3', from: { node: 'ci', pin: 0 }, to: { node: 'add', pin: 2 } },
        { id: '4', from: { node: 'add', pin: 0 }, to: { node: 's', pin: 0 } },
        { id: '5', from: { node: 'add', pin: 1 }, to: { node: 'co', pin: 0 } },
      ],
    };
    const fast = compile(c, lib);
    const full = compile(c, lib, { shortcut: false });
    expect(fast.gates.length).toBeLessThan(20);
    expect(full.gates.length).toBeGreaterThan(300);
    const simFast = new Simulation(fast);
    const simFull = new Simulation(full);
    const out = (comp: typeof fast, sim: Simulation) => [
      sim.values[comp.outputs[0].net],
      sim.values[comp.outputs[1].net],
    ];
    let seed = 7;
    for (let i = 0; i < 200; i++) {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      const a = (seed >> 4) & 0xffff;
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      const b = (seed >> 4) & 0xffff;
      const ci = seed & 1;
      const inputs = new Map([
        ['a', a],
        ['b', b],
        ['ci', ci],
      ]);
      simFast.settle(inputs);
      simFull.settle(inputs);
      expect(out(fast, simFast)).toEqual([(a + b + ci) & 0xffff, (a + b + ci) >> 16]);
      expect(out(full, simFull)).toEqual(out(fast, simFast));
    }
  });

  it('der Baustein, in den man hineinschaut, wird vollständig zerlegt und zeigt echte Signale', () => {
    const lib = fullLib();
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
    const shortcut = run(c, lib, { a: 1, b: 1 });
    expect(shortcut.comp.gates.length).toBe(1); // Halbaddierer ist eine Tabelle
    const innerAnd = lib.HA.circuit!.nodes.find((n) => n.type === 'AND')!;
    expect(shortcut.sim.valueOf(pinKey('h/', innerAnd.id, 'o', 0))).toBeUndefined();

    const drilled = run(c, lib, { a: 1, b: 1 }, { drill: ['h'] });
    expect(drilled.sim.valueOf(pinKey('', 's', 'i', 0))).toBe(0);
    expect(drilled.sim.valueOf(pinKey('h/', innerAnd.id, 'o', 0))).toBe(1); // carry
    // darunter bleibt alles Weitere abgekürzt
    expect(drilled.comp.gates.length).toBe(2);
  });
});
