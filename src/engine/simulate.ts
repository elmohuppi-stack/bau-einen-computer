import type { Compiled } from './compile';
import { maskOf } from './types';

/**
 * Deterministische Simulation.
 *
 * - Der Gatter-Graph wird in starke Zusammenhangskomponenten zerlegt (siehe compile.ts).
 *   Schleifenfreie Teile werden einmal in Abhängigkeitsreihenfolge berechnet.
 * - Rückgekoppelte Teile (z. B. ein Latch aus NAND-Gattern) werden schrittweise berechnet:
 *   In jedem Schritt rechnen ALLE Gatter der Schleife gleichzeitig aus dem Zustand des
 *   vorigen Schritts, jedes Gatter braucht genau einen Schritt. Das Ergebnis hängt damit
 *   nicht von der Reihenfolge ab. Kommt die Schleife nicht zur Ruhe, schwingt sie.
 * - D-Flip-Flops übernehmen ihren Wert bei steigender Taktflanke. Alle Flip-Flops einer Flanke
 *   tasten ihren Eingang gleichzeitig ab, bevor einer seinen Ausgang ändert.
 * - Der Zustand (Netzwerte, Flip-Flops, Latches) bleibt zwischen zwei Aufrufen erhalten.
 */
export class Simulation {
  readonly values: Int32Array;
  private readonly clkLast: Uint8Array;
  /** false, wenn mindestens eine Schleife nicht zur Ruhe kommt. */
  stable = true;

  constructor(readonly c: Compiled) {
    this.values = new Int32Array(c.netCount);
    this.clkLast = new Uint8Array(c.dffs.length);
  }

  /** Berechnet alle Gatter bis zum stabilen Zustand (ohne Taktflanken). */
  propagate(): boolean {
    const { gates, schedule } = this.c;
    const v = this.values;
    let stable = true;
    for (const step of schedule) {
      if (!step.cyclic) {
        const g = gates[step.gates[0]];
        const buf = g.buf;
        for (let i = 0; i < g.ins.length; i++) buf[i] = v[g.ins[i]];
        const outs = g.fn(buf);
        for (let k = 0; k < g.outs.length; k++) v[g.outs[k]] = outs[k];
        continue;
      }
      const limit = 64 + step.gates.length * 4;
      let settled = false;
      for (let n = 0; n < limit; n++) {
        const next = step.gates.map((gi) => {
          const g = gates[gi];
          return g.fn(g.ins.map((net) => v[net]));
        });
        let changed = false;
        step.gates.forEach((gi, idx) => {
          const g = gates[gi];
          for (let k = 0; k < g.outs.length; k++) {
            if (v[g.outs[k]] !== next[idx][k]) {
              v[g.outs[k]] = next[idx][k];
              changed = true;
            }
          }
        });
        if (!changed) {
          settled = true;
          break;
        }
      }
      if (!settled) stable = false;
    }
    return stable;
  }

  /** Setzt die Eingänge, lässt Taktflanken wirken und berechnet bis zum stabilen Zustand. */
  settle(inputs: Map<string, number>): boolean {
    const { inputs: pins, dffs } = this.c;
    const v = this.values;
    for (const p of pins) v[p.net] = (inputs.get(p.nodeId) ?? 0) & maskOf(p.width);

    let stable = true;
    // Mehrfach, weil ein Flip-Flop den Takt eines anderen erzeugen kann (Ripple-Zähler).
    for (let round = 0; round < 64; round++) {
      if (!this.propagate()) stable = false;
      const fire: number[] = [];
      const sampled: number[] = [];
      dffs.forEach((f, i) => {
        const clk = v[f.clk] & 1;
        if (clk === 1 && this.clkLast[i] === 0) {
          fire.push(i);
          sampled.push(v[f.d] & 1);
        }
        this.clkLast[i] = clk;
      });
      if (fire.length === 0) break;
      fire.forEach((i, k) => (v[dffs[i].q] = sampled[k]));
    }
    this.stable = stable;
    return stable;
  }

  valueOf(key: string): number | undefined {
    const net = this.c.pinNet.get(key);
    return net === undefined ? undefined : this.values[net];
  }
}
