import { describe, expect, it } from 'vitest';
import { compile, describeParts, pinKey } from '../engine/compile';
import { Simulation } from '../engine/simulate';
import { bits as pins, cloneCircuit } from '../engine/types';
import { buildSolution } from './builder';
import { runLevel } from './check';
import { LEVELS } from './levels';
import { withLoans } from './loan';

const byId = (id: string) => LEVELS.find((l) => l.id === id)!;
const at = (values: Record<string, number>) => new Map(Object.entries(values));

describe('Gedächtnis', () => {
  const lib = withLoans();
  // Zwei gekreuzte NAND: schwingen ohne die Sonderbehandlung beim Einschalten.
  const latch = buildSolution({ inputs: pins('s', 'r'), outputs: pins('q') }, (b) => {
    const ns = b.add('NOT', 190, 130);
    const nr = b.add('NOT', 190, 360);
    const top = b.add('NAND', 390, 160);
    const bottom = b.add('NAND', 390, 320);
    b.wire('in:s', 0, ns, 0);
    b.wire('in:r', 0, nr, 0);
    b.wire(ns, 0, top, 0);
    b.wire(bottom, 0, top, 1);
    b.wire(nr, 0, bottom, 0);
    b.wire(top, 0, bottom, 1);
    b.wire(top, 0, 'out:q', 0);
  });
  const q = pinKey('', 'out_q', 'i', 0);

  it('ein ruhendes Latch kommt beim Einschalten zur Ruhe', () => {
    const sim = new Simulation(compile(latch, lib));
    expect(sim.settle(at({}))).toBe(true);
  });

  it('behält seinen Wert, wenn die Schaltung neu übersetzt wird', () => {
    const before = new Simulation(compile(latch, lib));
    before.settle(at({ in_s: 1 }));
    before.settle(at({ in_s: 0 }));
    expect(before.valueOf(q)).toBe(1);
    const moved = cloneCircuit(latch);
    const after = new Simulation(compile(moved, lib));
    after.adopt(before);
    expect(after.settle(at({}))).toBe(true);
    expect(after.valueOf(q)).toBe(1);
  });

  it('ein Zähler zählt auch nach dem Neuaufbau weiter', () => {
    const counter = byId('counter').solution;
    const tick = (sim: Simulation) => {
      sim.settle(at({ in_clk: 1 }));
      sim.settle(at({ in_clk: 0 }));
    };
    const n = pinKey('', 'out_n', 'i', 0);
    const before = new Simulation(compile(counter, lib));
    before.settle(at({}));
    tick(before);
    tick(before);
    const after = new Simulation(compile(counter, lib));
    after.adopt(before);
    after.settle(at({}));
    expect(after.valueOf(n)).toBe(2);
    tick(after);
    expect(after.valueOf(n)).toBe(3);
  });

  it('jede Aufgabe des Kapitels lehnt eine leere Schaltung ab und nimmt die Lösung an', () => {
    for (const l of LEVELS.filter((x) => x.chapter === 'seq')) {
      const report = runLevel(l.solution, lib, l);
      expect(report.kind, l.id).toBe(l.spec.type === 'seq' ? 'seq' : 'comb');
      expect(report.passed, l.id).toBe(true);
      expect(runLevel({ ...l.solution, wires: [] }, lib, l).passed, l.id).toBe(false);
    }
  });

  it('nennt bei Speicherbausteinen die Flip-Flops', () => {
    expect(describeParts('REG4', lib)).toContain('4 Flip-Flops');
    expect(describeParts('NOT', lib)).toBe('1 NAND-Gattern');
  });
});
