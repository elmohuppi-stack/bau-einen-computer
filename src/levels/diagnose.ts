import { portLabel, t } from '../i18n';
import type { Level } from './levels';
import { formatValue } from '../engine/format';
import type { TestReport } from '../engine/validate';

/** Wahrheitstabellen bekannter Gatter, Zeilenreihenfolge (a,b) = 00, 01, 10, 11. */
const GATES2: Record<string, string | [string, string]> = {
  '0001': 'AND',
  '0111': 'OR',
  '0110': 'XOR',
  '1110': 'NAND',
  '1000': 'NOR',
  '1001': 'XNOR',
  '0011': ['a (der erste Eingang unverändert)', 'a (the first input unchanged)'],
  '0101': ['b (der zweite Eingang unverändert)', 'b (the second input unchanged)'],
  '1100': ['NICHT a', 'NOT a'],
  '1010': ['NICHT b', 'NOT b'],
  '0000': ['immer 0', 'always 0'],
  '1111': ['immer 1', 'always 1'],
  '0010': ['a UND NICHT b', 'a AND NOT b'],
  '0100': ['NICHT a UND b', 'NOT a AND b'],
  '1011': ['a ODER NICHT b', 'a OR NOT b'],
  '1101': ['NICHT a ODER b', 'NOT a OR b'],
};

const gateName = (g: string | [string, string]) => (typeof g === 'string' ? g : t(...g));

/**
 * Sucht nach einer verständlichen Erklärung, warum eine Schaltung falsch rechnet.
 * Gibt kurze Sätze zurück, die direkt dem Spieler gezeigt werden.
 */
export function diagnose(report: TestReport, level: Level, signed = false): string[] {
  if (report.kind !== 'comb' || report.passed || report.rows.length === 0) return [];
  const out: string[] = [];
  const allBits = level.inputs.every((p) => p.width === 1);

  level.outputs.forEach((port, o) => {
    const rows = report.rows.filter((r) => r.expected[o] !== null);
    if (!rows.some((r) => r.expected[o] !== r.actual[o])) return;
    const first = rows[0].actual[o];

    if (rows.every((r) => r.actual[o] === first)) {
      out.push(
        t(
          `Der Ausgang ${port.name} zeigt immer ${formatValue(first, port.width, signed)}, egal was du an den Schaltern einstellst. Er ist wohl nicht richtig angeschlossen.`,
          `Output ${portLabel(port.name)} always shows ${formatValue(first, port.width, signed)}, whatever you set on the switches. It is probably not connected properly.`,
        ),
      );
      return;
    }

    if (report.exhaustive) {
      // Hängt der Ausgang überhaupt von einem Eingang ab, den er brauchen würde?
      level.inputs.forEach((inp, i) => {
        const dependsExpected = rows.some((r) =>
          rows.some(
            (q) => q !== r && q.inputs.every((v, k) => k === i || v === r.inputs[k]) && q.expected[o] !== r.expected[o],
          ),
        );
        const dependsActual = rows.some((r) =>
          rows.some(
            (q) => q !== r && q.inputs.every((v, k) => k === i || v === r.inputs[k]) && q.actual[o] !== r.actual[o],
          ),
        );
        if (dependsExpected && !dependsActual) {
          out.push(
            t(
              `Der Ausgang ${port.name} reagiert gar nicht auf ${inp.name}. Ist ${inp.name} richtig angeschlossen?`,
              `Output ${portLabel(port.name)} does not react to ${portLabel(inp.name)} at all. Is ${portLabel(inp.name)} connected properly?`,
            ),
          );
        }
      });

      if (allBits && level.inputs.length === 2 && port.width === 1 && rows.length === 4) {
        const got = rows.map((r) => r.actual[o]).join('');
        const want = rows.map((r) => r.expected[o]).join('');
        if (GATES2[got] && GATES2[want]) {
          out.push(
            t(
              `Der Ausgang ${port.name} verhält sich wie ${gateName(GATES2[got])}. Gesucht ist aber ${gateName(GATES2[want])}.`,
              `Output ${portLabel(port.name)} behaves like ${gateName(GATES2[got])}. But ${gateName(GATES2[want])} is wanted.`,
            ),
          );
        }
      }
    }
  });
  return out;
}
