import { cloneCircuit, type Circuit, type ComponentDef } from '../engine/types';
import { inId, outId } from './builder';
import type { Level } from './levels';

/** Macht aus der gelösten Aufgabe einen wiederverwendbaren Baustein. */
export function defFromLevel(level: Level, circuit: Circuit): ComponentDef {
  const p = level.produces!;
  return {
    id: p.id,
    name: p.name,
    symbol: p.symbol,
    description: p.description,
    inputs: [...level.inputs],
    outputs: [...level.outputs],
    inputNodes: level.inputs.map(inId),
    outputNodes: level.outputs.map(outId),
    circuit: cloneCircuit(circuit),
  };
}

/** Macht aus einer Schaltung der Freien Werkstatt einen Baustein (Pins nach y-Position sortiert). */
export function defFromCircuit(id: string, name: string, circuit: Circuit): ComponentDef {
  const byPos = (kind: 'INPUT' | 'OUTPUT') =>
    circuit.nodes.filter((n) => n.kind === kind).sort((a, b) => a.y - b.y || a.x - b.x);
  const ins = byPos('INPUT');
  const outs = byPos('OUTPUT');
  return {
    id,
    name,
    symbol: name.slice(0, 4),
    description: 'Eigener Baustein aus der Freien Werkstatt.',
    inputs: ins.map((n) => n.label ?? '?'),
    outputs: outs.map((n) => n.label ?? '?'),
    inputNodes: ins.map((n) => n.id),
    outputNodes: outs.map((n) => n.id),
    circuit: cloneCircuit(circuit),
  };
}
