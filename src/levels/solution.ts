import type { Circuit } from '../engine/types';

const nodeKey = (n: Circuit['nodes'][number]) =>
  JSON.stringify([n.id, n.kind, n.type ?? '', n.label ?? '', n.width ?? 1, n.value ?? 0, n.fixed === true]);

const wireKey = (w: Circuit['wires'][number]) => JSON.stringify([w.id, w.from.node, w.from.pin, w.to.node, w.to.pin]);

/**
 * Struktur einer Schaltung ohne Positionen. Reihenfolge der Knoten/Leitungen zählt nicht,
 * IDs dagegen schon: So wird eine tatsächlich geladene Musterlösung erkannt, nicht eine
 * unabhängig nachgebaute (die andere IDs hat).
 */
export function circuitStructureKey(circuit: Circuit): string {
  return JSON.stringify({
    nodes: circuit.nodes.map(nodeKey).sort(),
    wires: circuit.wires.map(wireKey).sort(),
  });
}

export function isSolutionCircuit(circuit: Circuit, solution: Circuit): boolean {
  return circuitStructureKey(circuit) === circuitStructureKey(solution);
}
