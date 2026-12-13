import { describe, expect, it } from 'vitest';
import { cloneCircuit } from '../engine/types';
import { LEVELS } from './levels';
import { circuitStructureKey, isSolutionCircuit } from './solution';

const level = LEVELS.find((l) => l.id === 'mystery')!;

describe('Musterlösungserkennung', () => {
  it('erkennt eine geladene Musterlösung', () => {
    expect(isSolutionCircuit(cloneCircuit(level.solution), level.solution)).toBe(true);
  });

  it('ignoriert Positionen, aber keine Inhalte', () => {
    const moved = cloneCircuit(level.solution);
    moved.nodes = moved.nodes.map((n) => ({ ...n, x: n.x + 37, y: n.y + 11 }));
    expect(isSolutionCircuit(moved, level.solution)).toBe(true);

    const changed = cloneCircuit(level.solution);
    changed.wires = changed.wires.slice(0, -1);
    expect(isSolutionCircuit(changed, level.solution)).toBe(false);
  });

  it('verwechselt eine unabhängig gebaute Schaltung mit anderen IDs nicht mit der Lösung', () => {
    const other = cloneCircuit(level.solution);
    other.nodes = other.nodes.map((n) => ({ ...n, id: `x_${n.id}` }));
    other.wires = other.wires.map((w) => ({
      ...w,
      id: `x_${w.id}`,
      from: { ...w.from, node: `x_${w.from.node}` },
      to: { ...w.to, node: `x_${w.to.node}` },
    }));
    expect(circuitStructureKey(other)).not.toBe(circuitStructureKey(level.solution));
    expect(isSolutionCircuit(other, level.solution)).toBe(false);
  });
});
