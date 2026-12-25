/** Hilfen zum Debuggen: Was hat sich geändert, was wurde besser, was haben falsche Fälle gemeinsam? */
import type { Circuit, Port } from '../engine/types';
import type { TestReport } from '../engine/validate';

/**
 * Zahl der Änderungen zwischen zwei Schaltungen: hinzugefügte und entfernte Bauteile, dazu Eingänge bleibender
 * Bauteile, die jetzt anders gespeist werden. Verschieben zählt nicht.
 */
export function countChanges(before: Circuit, after: Circuit): number {
  const ids = (c: Circuit) => new Set(c.nodes.map((n) => n.id));
  const a = ids(before);
  const b = ids(after);
  const nodes = [...a].filter((id) => !b.has(id)).length + [...b].filter((id) => !a.has(id)).length;
  const sources = (c: Circuit) =>
    new Map(c.wires.map((w) => [JSON.stringify([w.to.node, w.to.pin]), JSON.stringify([w.from.node, w.from.pin])]));
  const from = sources(before);
  const to = sources(after);
  let pins = 0;
  for (const key of new Set([...from.keys(), ...to.keys()])) {
    const [node] = JSON.parse(key) as [string, number];
    if (a.has(node) && b.has(node) && from.get(key) !== to.get(key)) pins += 1;
  }
  return nodes + pins;
}

/** Fälle, die seit der letzten Prüfung richtig bzw. falsch geworden sind. */
export function compareRuns(before: TestReport, after: TestReport): { fixed: number; broken: number } | null {
  if (before.rows.length !== after.rows.length || !after.rows.length) return null;
  let fixed = 0;
  let broken = 0;
  after.rows.forEach((row, i) => {
    if (row.ok && !before.rows[i].ok) fixed += 1;
    if (!row.ok && before.rows[i].ok) broken += 1;
  });
  return { fixed, broken };
}

/** Eingänge, die in allen falschen Fällen denselben Wert haben (aber nicht in allen Fällen überhaupt). */
export function commonInFailures(report: TestReport, inputs: Port[]): { name: string; value: number }[] {
  const failed = report.rows.filter((r) => !r.ok);
  if (!failed.length) return [];
  return inputs.flatMap((port, i) => {
    const value = failed[0].inputs[i];
    const shared = failed.every((r) => r.inputs[i] === value);
    const trivial = report.rows.every((r) => r.inputs[i] === value);
    return shared && !trivial ? [{ name: port.name, value }] : [];
  });
}
