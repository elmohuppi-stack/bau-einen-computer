import { t } from '../i18n';
import type { Compiled } from './compile';
import { compileExpr } from './expr';
import { Simulation } from './simulate';
import { maskOf, type Port } from './types';

/** Ein Schritt eines zeitlichen Tests (Testablauf). */
export interface SeqStep {
  /** Eingänge setzen (nicht genannte behalten ihren Wert). */
  set?: Record<string, number>;
  /** Einen Taktimpuls (0→1→0) auf alle Eingänge namens "clk" geben. */
  clock?: boolean;
  /** Erwartete Ausgabewerte nach diesem Schritt. */
  expect?: Record<string, number>;
  note?: string;
}

/**
 * Wie eine Aufgabe geprüft wird – als reine Daten.
 *  - expr: Kombinatorik. Jeder Ausgang hat einen Ausdruck über die Eingänge; geprüft werden alle
 *    Eingangskombinationen (bei mehr als 10 Eingangsbits Randfälle und Stichproben).
 *  - seq: Testablauf über mehrere Schritte und Taktimpulse (für Schaltungen mit Gedächtnis).
 */
export type Spec = { type: 'expr'; outputs: Record<string, string> } | { type: 'seq'; steps: SeqStep[] };

export interface TestRow {
  /** Werte aller Eingänge (je Anschluss ein Wert). */
  inputs: number[];
  /** Soll je Ausgang; null = in diesem Schritt nicht geprüft. */
  expected: (number | null)[];
  actual: number[];
  ok: boolean;
  note?: string;
  clock?: boolean;
}

export interface TestReport {
  kind: 'comb' | 'seq';
  rows: TestRow[];
  passed: boolean;
  /** Fehlende oder falsch breite Ein-/Ausgänge, Instabilität usw. */
  problems: string[];
  exhaustive: boolean;
}

/** Alle Eingangskombinationen (bei mehr als 10 Bit: Randfälle und Stichproben, deterministisch). */
export function inputVectors(ports: Port[]): { vectors: number[][]; exhaustive: boolean } {
  const total = ports.reduce((s, p) => s + p.width, 0);
  if (total <= 10) {
    const vectors: number[][] = [];
    for (let v = 0; v < 1 << total; v++) {
      const vec = Array.from({ length: ports.length }, () => 0);
      let rest = v;
      for (let i = ports.length - 1; i >= 0; i--) {
        vec[i] = rest & maskOf(ports[i].width);
        rest >>= ports[i].width;
      }
      vectors.push(vec);
    }
    return { vectors, exhaustive: true };
  }

  const seen = new Set<string>();
  const vectors: number[][] = [];
  const add = (vec: number[]) => {
    const k = vec.join(',');
    if (!seen.has(k)) {
      seen.add(k);
      vectors.push(vec);
    }
  };
  const cands = ports.map((p) => {
    const max = maskOf(p.width);
    return [...new Set([0, 1, max, max >> 1, (max >> 1) + 1, 0x5555 & max, 0xaaaa & max].map((x) => x & max))];
  });
  const product = cands.reduce((s, c) => s * c.length, 1);
  if (product <= 500) {
    const rec = (i: number, acc: number[]) => {
      if (i === ports.length) return add(acc);
      for (const c of cands[i]) rec(i + 1, [...acc, c]);
    };
    rec(0, []);
  }
  let seed = 12345;
  for (let n = 0; n < 300; n++) {
    add(
      ports.map((p) => {
        seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
        return (seed >> 8) & maskOf(p.width);
      }),
    );
  }
  return { vectors, exhaustive: false };
}

function check(c: Compiled, inPorts: Port[], outPorts: Port[]) {
  const problems: string[] = [];
  const ins = inPorts.map((p) => {
    const pin = c.inputs.find((i) => i.label === p.name);
    if (!pin) problems.push(t(`Eingang „${p.name}“ fehlt.`, `Input “${p.name}” is missing.`));
    else if (pin.width !== p.width)
      problems.push(
        t(`Eingang „${p.name}“ muss ${p.width} Bit breit sein.`, `Input “${p.name}” has to be ${p.width} bits wide.`),
      );
    return pin;
  });
  const outs = outPorts.map((p) => {
    const pin = c.outputs.find((o) => o.label === p.name);
    if (!pin) problems.push(t(`Ausgang „${p.name}“ fehlt.`, `Output “${p.name}” is missing.`));
    else if (pin.width !== p.width)
      problems.push(
        t(`Ausgang „${p.name}“ muss ${p.width} Bit breit sein.`, `Output “${p.name}” has to be ${p.width} bits wide.`),
      );
    return pin;
  });
  for (const e of c.errors) problems.push(e);
  return { ins, outs, problems };
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function invalidReport(kind: 'comb' | 'seq', message: string): TestReport {
  return {
    kind,
    rows: [],
    passed: false,
    problems: [t(`Die Aufgabe ist fehlerhaft: ${message}`, `The task is broken: ${message}`)],
    exhaustive: false,
  };
}

/** Prüft eine Schaltung gegen die Vorgabe einer Aufgabe. Ein- und Ausgänge werden über ihre Beschriftung zugeordnet. */
export function runSpec(c: Compiled, inPorts: Port[], outPorts: Port[], spec: Spec): TestReport {
  const { ins, outs, problems } = check(c, inPorts, outPorts);
  const sim = new Simulation(c);
  const ready = problems.length === 0;

  const apply = (values: number[]) => {
    const map = new Map<string, number>();
    ins.forEach((p, i) => p && map.set(p.nodeId, values[i]));
    return sim.settle(map);
  };
  const read = () => outs.map((o) => (o ? sim.values[o.net] : 0));

  if (spec.type === 'expr') {
    let exprs: ReturnType<typeof compileExpr>[];
    try {
      exprs = outPorts.map((p) => {
        const src = spec.outputs[p.name];
        if (src === undefined)
          throw new Error(t(`Aufgabe: Ausdruck für „${p.name}“ fehlt`, `Task: expression for “${p.name}” is missing`));
        return compileExpr(src);
      });
    } catch (e) {
      return invalidReport('comb', errorMessage(e));
    }
    const { vectors, exhaustive } = inputVectors(inPorts);
    let unstable = false;
    const rows: TestRow[] = [];
    try {
      for (const vec of vectors) {
        const env: Record<string, number> = {};
        inPorts.forEach((p, i) => (env[p.name] = vec[i]));
        const expected = outPorts.map((p, i) => exprs[i](env) & maskOf(p.width));
        const stable = apply(vec);
        if (!stable) unstable = true;
        const actual = read();
        rows.push({ inputs: vec, expected, actual, ok: ready && stable && expected.every((e, i) => e === actual[i]) });
      }
    } catch (e) {
      return invalidReport('comb', errorMessage(e));
    }
    if (unstable)
      problems.push(
        t(
          'Die Schaltung kommt nicht zur Ruhe (ein Signal schwingt).',
          'The circuit does not settle (a signal is oscillating).',
        ),
      );
    return { kind: 'comb', rows, passed: ready && rows.every((r) => r.ok), problems, exhaustive };
  }

  // Testablauf
  if (!Array.isArray(spec.steps))
    return invalidReport('seq', t('Der Testablauf fehlt.', 'The test sequence is missing.'));
  const steps: SeqStep[] = spec.steps;
  for (const step of steps) {
    if (!step || typeof step !== 'object')
      return invalidReport(
        'seq',
        t('Der Testablauf enthält einen ungültigen Schritt.', 'The test sequence contains an invalid step.'),
      );
  }
  const current: Record<string, number> = Object.fromEntries(inPorts.map((p) => [p.name, 0]));
  const vec = () => inPorts.map((p) => current[p.name]);
  let unstableSeq = !apply(vec());
  const rows: TestRow[] = steps.map((step) => {
    const setValues: Record<string, unknown> =
      step.set && typeof step.set === 'object' && !Array.isArray(step.set) ? step.set : {};
    for (const [k, v] of Object.entries(setValues)) {
      const port = inPorts.find((p) => p.name === k);
      if (port && typeof v === 'number') current[k] = v & maskOf(port.width);
    }
    let stable = apply(vec());
    if (step.clock) {
      for (const p of inPorts) {
        if (p.name.toLowerCase() === 'clk') {
          current[p.name] = 1;
          stable = apply(vec()) && stable;
          current[p.name] = 0;
          stable = apply(vec()) && stable;
        }
      }
    }
    const actual = read();
    const expectation: Record<string, unknown> =
      step.expect && typeof step.expect === 'object' && !Array.isArray(step.expect) ? step.expect : {};
    const expected = outPorts.map((p) => {
      const raw = expectation[p.name];
      return typeof raw === 'number' ? raw & maskOf(p.width) : null;
    });
    if (!stable) unstableSeq = true;
    const ok = ready && stable && expected.every((e, i) => e === null || e === actual[i]);
    return { inputs: vec(), expected, actual, ok, note: step.note, clock: step.clock };
  });
  if (unstableSeq)
    problems.push(
      t(
        'Die Schaltung kommt nicht zur Ruhe (ein Signal schwingt).',
        'The circuit does not settle (a signal is oscillating).',
      ),
    );
  return { kind: 'seq', rows, passed: ready && !unstableSeq && rows.every((r) => r.ok), problems, exhaustive: true };
}

/** Wahrheitstabelle ohne Sollwerte (Freie Werkstatt). Nur für Schaltungen ohne Gedächtnis. */
export function truthTable(c: Compiled): { inputs: number[]; outputs: number[]; stable: boolean }[] | null {
  const total = c.inputs.reduce((s, i) => s + i.width, 0);
  if (total > 8 || c.dffs.length > 0 || c.schedule.some((s) => s.cyclic)) return null;
  const { vectors } = inputVectors(c.inputs.map((i) => ({ name: i.label, width: i.width })));
  const sim = new Simulation(c);
  return vectors.map((vec) => {
    const map = new Map<string, number>();
    c.inputs.forEach((n, i) => map.set(n.nodeId, vec[i]));
    const stable = sim.settle(map);
    return { inputs: vec, outputs: c.outputs.map((o) => sim.values[o.net]), stable };
  });
}
