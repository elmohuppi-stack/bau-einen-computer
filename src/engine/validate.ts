import type { Compiled } from './compile';
import { evaluate } from './simulate';

export interface TestRow {
  inputs: number[];
  expected: number[];
  actual: number[];
  ok: boolean;
  stable: boolean;
}

export interface TestReport {
  rows: TestRow[];
  passed: boolean;
  /** Fehlende Ein- oder Ausgänge (nach Beschriftung). */
  missing: string[];
  exhaustive: boolean;
}

export function bitsOf(value: number, width: number): number[] {
  return Array.from({ length: width }, (_, i) => (value >> (width - 1 - i)) & 1);
}

/** Alle Eingangskombinationen (bei mehr als 10 Eingängen eine Stichprobe). */
export function inputCombos(width: number): { combos: number[][]; exhaustive: boolean } {
  if (width <= 10) {
    return { combos: Array.from({ length: 1 << width }, (_, v) => bitsOf(v, width)), exhaustive: true };
  }
  const combos = [bitsOf(0, width), bitsOf(2 ** width - 1, width)];
  let seed = 12345;
  for (let i = 0; i < 400; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    combos.push(Array.from({ length: width }, (_, k) => (seed >> (k % 31)) & 1));
  }
  return { combos, exhaustive: false };
}

/** Prüft eine Schaltung gegen eine Sollfunktion. Ein- und Ausgänge werden über ihre Beschriftung zugeordnet. */
export function runTests(
  c: Compiled,
  inputLabels: string[],
  outputLabels: string[],
  fn: (ins: number[]) => number[],
): TestReport {
  const inNodes = inputLabels.map((l) => c.inputs.find((i) => i.label === l));
  const outPins = outputLabels.map((l) => c.outputs.find((o) => o.label === l));
  const missing = [
    ...inputLabels.filter((_, i) => !inNodes[i]),
    ...outputLabels.filter((_, i) => !outPins[i]),
  ];
  const { combos, exhaustive } = inputCombos(inputLabels.length);
  const rows: TestRow[] = [];
  let prev: Uint8Array | undefined;
  for (const ins of combos) {
    const map = new Map<string, number>();
    inNodes.forEach((n, i) => n && map.set(n.nodeId, ins[i]));
    const res = evaluate(c, map, prev);
    prev = res.values;
    const expected = fn(ins);
    const actual = outPins.map((o) => (o ? res.values[o.net] : 0));
    const ok = res.stable && missing.length === 0 && expected.every((e, i) => e === actual[i]);
    rows.push({ inputs: ins, expected, actual, ok, stable: res.stable });
  }
  return { rows, passed: missing.length === 0 && rows.every((r) => r.ok), missing, exhaustive };
}

/** Wahrheitstabelle ohne Sollwerte (Freie Werkstatt). */
export function truthTable(c: Compiled): { inputs: number[]; outputs: number[]; stable: boolean }[] | null {
  if (c.inputs.length > 8) return null;
  const { combos } = inputCombos(c.inputs.length);
  let prev: Uint8Array | undefined;
  return combos.map((ins) => {
    const map = new Map<string, number>();
    c.inputs.forEach((n, i) => map.set(n.nodeId, ins[i]));
    const res = evaluate(c, map, prev);
    prev = res.values;
    return { inputs: ins, outputs: c.outputs.map((o) => res.values[o.net]), stable: res.stable };
  });
}
