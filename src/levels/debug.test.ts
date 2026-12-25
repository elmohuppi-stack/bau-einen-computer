import { describe, expect, it } from 'vitest';
import { cloneCircuit } from '../engine/types';
import { runLevel } from './check';
import { commonInFailures, compareRuns, countChanges } from './debug';
import { LEVELS } from './levels';
import { withLoans } from './loan';
import { methods, methodById } from './methods';

const vote = LEVELS.find((l) => l.id === 'repair-vote')!;

describe('Fehlersuche', () => {
  it('zählt Änderungen, aber kein Verschieben', () => {
    const moved = cloneCircuit(vote.start!);
    moved.nodes[0].x += 50;
    expect(countChanges(vote.start!, moved)).toBe(0);
    const rewired = cloneCircuit(vote.start!);
    rewired.wires[0] = { ...rewired.wires[0], from: rewired.wires[1].from };
    expect(countChanges(vote.start!, rewired)).toBe(1);
    const removed = cloneCircuit(vote.start!);
    const gate = removed.nodes.find((n) => n.kind === 'COMP')!.id;
    removed.nodes = removed.nodes.filter((n) => n.id !== gate);
    removed.wires = removed.wires.filter((w) => w.from.node !== gate && w.to.node !== gate);
    // Das Bauteil selbst und der Eingang des nachfolgenden Gatters.
    expect(countChanges(vote.start!, removed)).toBe(2);
  });

  it('meldet Fortschritt und Gemeinsamkeiten der falschen Fälle', () => {
    const lib = withLoans();
    const broken = runLevel(vote.start!, lib, vote);
    const fixed = runLevel(vote.solution, lib, vote);
    expect(compareRuns(broken, fixed)).toEqual({ fixed: 2, broken: 0 });
    expect(compareRuns(fixed, broken)).toEqual({ fixed: 0, broken: 2 });
    expect(commonInFailures(broken, vote.inputs)).toEqual([{ name: 'b', value: 0 }]);
  });

  it('jede genannte Methode gibt es, und jede Reparaturaufgabe erklärt ihre Ursache', () => {
    for (const l of LEVELS) if (l.method) expect(methodById(l.method), l.id).toBeDefined();
    for (const l of LEVELS.filter((x) => x.tag === 'Reparatur')) expect(l.cause, l.id).toBeTruthy();
    expect(new Set(methods().map((m) => m.id)).size).toBe(methods().length);
  });

  it('die Methoden-Aufgabe zum Vergleichen weicht anfangs in genau zwei Feldern ab', () => {
    const l = LEVELS.find((x) => x.id === 'compare')!;
    const start = runLevel(l.start!, withLoans(), l);
    expect(start.problems).toEqual([]);
    expect(start.rows.filter((r) => !r.ok)).toHaveLength(2);
  });
});
