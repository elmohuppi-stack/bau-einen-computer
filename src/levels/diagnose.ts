import type { Level } from './levels';
import { formatValue } from '../engine/format';
import type { TestReport } from '../engine/validate';

/** Wahrheitstabellen bekannter Gatter, Zeilenreihenfolge (a,b) = 00, 01, 10, 11. */
const GATES2: Record<string, string> = {
  '0001': 'AND',
  '0111': 'OR',
  '0110': 'XOR',
  '1110': 'NAND',
  '1000': 'NOR',
  '1001': 'XNOR',
  '0011': 'a (der erste Eingang unverändert)',
  '0101': 'b (der zweite Eingang unverändert)',
  '1100': 'NICHT a',
  '1010': 'NICHT b',
  '0000': 'immer 0',
  '1111': 'immer 1',
  '0010': 'a UND NICHT b',
  '0100': 'NICHT a UND b',
  '1011': 'a ODER NICHT b',
  '1101': 'NICHT a ODER b',
};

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
        `Der Ausgang ${port.name} zeigt immer ${formatValue(first, port.width, signed)}, egal was du an den Schaltern einstellst. Er ist wohl nicht richtig angeschlossen.`,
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
            `Der Ausgang ${port.name} reagiert gar nicht auf ${inp.name}. Ist ${inp.name} richtig angeschlossen?`,
          );
        }
      });

      if (allBits && level.inputs.length === 2 && port.width === 1 && rows.length === 4) {
        const got = rows.map((r) => r.actual[o]).join('');
        const want = rows.map((r) => r.expected[o]).join('');
        if (GATES2[got] && GATES2[want]) {
          out.push(`Der Ausgang ${port.name} verhält sich wie ${GATES2[got]}. Gesucht ist aber ${GATES2[want]}.`);
        }
      }
    }
  });
  return out;
}
