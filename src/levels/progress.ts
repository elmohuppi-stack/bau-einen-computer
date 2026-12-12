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
    inputs: level.inputs.map((p) => ({ ...p })),
    outputs: level.outputs.map((p) => ({ ...p })),
    inputNodes: level.inputs.map((p) => inId(p.name)),
    outputNodes: level.outputs.map((p) => outId(p.name)),
    circuit: cloneCircuit(circuit),
  };
}

/** Macht aus einer Schaltung der Freien Werkstatt einen Baustein. Die Reihenfolge der Anschlüsse ist die Reihenfolge, in der die Schalter und Lampen angelegt wurden. */
export function defFromCircuit(id: string, name: string, circuit: Circuit): ComponentDef {
  const ins = circuit.nodes.filter((n) => n.kind === 'INPUT');
  const outs = circuit.nodes.filter((n) => n.kind === 'OUTPUT');
  return {
    id,
    name,
    symbol: name.slice(0, 4),
    description: 'Eigener Baustein aus der Freien Werkstatt.',
    inputs: ins.map((n) => ({ name: n.label ?? '?', width: n.width ?? 1 })),
    outputs: outs.map((n) => ({ name: n.label ?? '?', width: n.width ?? 1 })),
    inputNodes: ins.map((n) => n.id),
    outputNodes: outs.map((n) => n.id),
    circuit: cloneCircuit(circuit),
  };
}
