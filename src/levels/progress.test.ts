import { describe, expect, it } from 'vitest';
import { countGates } from '../engine/compile';
import type { Circuit } from '../engine/types';
import { emptySave, migrate } from '../storage/db';
import { runLevel } from './check';
import { LEVELS } from './levels';
import { withLoans } from './loan';
import { applySolved, markRestarted, markSolutionLoaded } from './progress';

const xor = LEVELS.find((l) => l.id === 'xor')!;
const own = LEVELS.find((l) => l.id === 'xor4')!.solution;

describe('Lernstand', () => {
  it('„mit Lösung“ verschwindet erst nach Neubeginn und eigener Lösung', () => {
    let s = markSolutionLoaded(emptySave(), 'xor');
    s = applySolved(s, xor, xor.solution, false, withLoans());
    expect(s.completed).toEqual(['xor']);
    expect(s.assisted).toEqual(['xor']);
    expect(s.solutionLoaded).toEqual(['xor']);
    s = markRestarted(s, 'xor');
    expect(s.assisted).toEqual(['xor']);
    expect(s.solutionLoaded).toEqual([]);
    s = applySolved(s, xor, own, true, withLoans());
    expect(s.assisted).toEqual([]);
    expect(s.completed).toEqual(['xor']);
  });

  it('wer selbst gelöst hat, behält Status und eigenen Baustein trotz geladener Lösung', () => {
    const solved = applySolved(emptySave(), xor, own, true, withLoans());
    const after = applySolved(markSolutionLoaded(solved, 'xor'), xor, xor.solution, false, withLoans());
    expect(after.assisted).toEqual([]);
    expect(after.library.XOR).toEqual(solved.library.XOR);
  });

  it('eine selbst gefundene sparsame Fassung ersetzt den Baustein, eine größere nicht mehr', () => {
    const xor4 = LEVELS.find((l) => l.id === 'xor4')!;
    let s = applySolved(emptySave(), xor, xor.solution, true, withLoans());
    expect(countGates('XOR', withLoans(s.library))).toBe(6);
    const copied = applySolved(s, xor4, xor4.solution, false, withLoans(s.library));
    expect(countGates('XOR', withLoans(copied.library))).toBe(6);
    s = applySolved(s, xor4, xor4.solution, true, withLoans(s.library));
    expect(countGates('XOR', withLoans(s.library))).toBe(4);
    s = applySolved(s, xor, xor.solution, true, withLoans(s.library));
    expect(countGates('XOR', withLoans(s.library))).toBe(4);
  });

  it('der Addierer/Subtrahierer mit einem Addierer ist sparsamer und bleibt austauschbar', () => {
    const one = LEVELS.find((l) => l.id === 'addsub4-one')!;
    const s = applySolved(emptySave(), one, one.solution, true, withLoans());
    const lib = withLoans(s.library);
    expect(countGates('ADDSUB4', lib)).toBeLessThan(countGates('ADDSUB4', withLoans()) / 2);
    const alu = LEVELS.find((l) => l.id === 'alu4')!;
    expect(runLevel(alu.solution, lib, alu).passed).toBe(true);
    const old = LEVELS.find((l) => l.id === 'addsub4')!.solution;
    const two: Circuit = { ...old, nodes: old.nodes.map((n) => (n.type === 'SUB4' ? { ...n, type: 'ADD4' } : n)) };
    expect(runLevel(two, lib, one).problems.join(' ')).toContain('höchstens 1');
  });

  it('alte Schaltungen mit Multiplexer rechnen nach der Umbenennung der Anschlüsse genauso', () => {
    const mystery = LEVELS.find((l) => l.id === 'mystery')!;
    const mux4 = LEVELS.find((l) => l.id === 'mux4')!;
    // Stand vor Version 3: Anschlüsse a (Steuerung), b (bei 1), c (bei 0).
    const oldWiring = JSON.parse(JSON.stringify(mux4.solution)) as Circuit;
    const mux = new Set(oldWiring.nodes.filter((n) => n.type === 'MUX').map((n) => n.id));
    for (const w of oldWiring.wires) if (mux.has(w.to.node) && w.to.pin > 0) w.to.pin = 3 - w.to.pin;
    const oldMux = {
      id: 'MUX',
      name: 'Multiplexer',
      inputs: mystery.inputs,
      outputs: mystery.outputs,
      inputNodes: ['in_a', 'in_b', 'in_c'],
      outputNodes: ['out_out'],
      circuit: mystery.solution,
    };
    const v2 = { version: 2, library: { MUX: oldMux }, drafts: { mux4: oldWiring } };
    const s = migrate(JSON.parse(JSON.stringify(v2)))!;
    expect(s.library.MUX.inputs.map((p) => p.name)).toEqual(['sel', 'a', 'b']);
    expect(runLevel(s.drafts.mux4, withLoans(s.library), mux4).passed).toBe(true);
    // Eine zweite Migration ändert nichts mehr.
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it('jede Vorhersagefrage hat eine gültige richtige Antwort', () => {
    const asked = LEVELS.filter((l) => l.prediction);
    expect(asked.length).toBeGreaterThanOrEqual(6);
    for (const l of asked) expect(l.prediction!.choices[l.prediction!.correct], l.id).toBeTruthy();
  });
});
