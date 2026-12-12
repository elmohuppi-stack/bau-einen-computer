import type { Compiled } from './compile';

export interface SimResult {
  values: Uint8Array;
  /** false, wenn die Schaltung nicht zur Ruhe kommt (z. B. ein Ring aus NOT-Gattern). */
  stable: boolean;
}

/**
 * Kombinatorische Simulation: Änderungen werden ereignisgesteuert durch die Gatter
 * propagiert, bis sich kein Signal mehr ändert. Ein Vorzustand (prev) bleibt erhalten,
 * damit später auch rückgekoppelte Schaltungen (Flip-Flops) ihren Zustand behalten.
 */
export function evaluate(c: Compiled, inputValues: Map<string, number>, prev?: Uint8Array): SimResult {
  const values = prev && prev.length === c.netCount ? new Uint8Array(prev) : new Uint8Array(c.netCount);
  for (const inp of c.inputs) values[inp.net] = inputValues.get(inp.nodeId) ? 1 : 0;

  const queued = new Uint8Array(c.gates.length);
  const queue: number[] = [];
  for (let i = 0; i < c.gates.length; i++) {
    queue.push(i);
    queued[i] = 1;
  }

  const limit = c.gates.length * 200 + 1000;
  let steps = 0;
  let head = 0;
  while (head < queue.length) {
    if (++steps > limit) return { values, stable: false };
    const gi = queue[head++];
    queued[gi] = 0;
    const g = c.gates[gi];
    const outs = g.fn(g.ins.map((n) => values[n]));
    for (let k = 0; k < g.outs.length; k++) {
      const net = g.outs[k];
      if (values[net] !== outs[k]) {
        values[net] = outs[k];
        for (const f of c.fanout[net]) {
          if (!queued[f]) {
            queued[f] = 1;
            queue.push(f);
          }
        }
      }
    }
    // Speicher der Warteschlange gelegentlich freigeben.
    if (head > 4096 && head * 2 > queue.length) {
      queue.splice(0, head);
      head = 0;
    }
  }
  return { values, stable: true };
}
