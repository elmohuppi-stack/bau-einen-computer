import { formatValue } from '../engine/format';
import type { TestReport } from '../engine/validate';
import { commonInFailures } from '../levels/debug';
import type { Level } from '../levels/levels';
import { DEBUG_STEPS } from '../levels/methods';

interface Props {
  level: Level;
  /** Ergebnis der letzten Prüfung; bleibt stehen, während man umbaut. */
  report?: TestReport;
  /** Vergleich der letzten Prüfung mit der davor. */
  delta?: { fixed: number; broken: number } | null;
  /** Änderungen an der Schaltung seit der letzten Prüfung. */
  changes: number;
  signed?: boolean;
  onPickRow: (row: number[]) => void;
  onShowSignals: () => void;
}

const cases = (n: number) => (n === 1 ? '1 Fall' : `${n} Fälle`);

/** Geführte Fehlersuche in sieben Schritten. In Rätseln werden keine falschen Fälle genannt. */
export function DebugGuide({ level, report, delta, changes, signed = false, onPickRow, onShowSignals }: Props) {
  const secret = level.hideExpected;
  const failed = report?.rows.filter((r) => !r.ok) ?? [];
  const fail = failed[0];
  const sequence = report?.kind === 'seq';
  // In einem Ablauf zählt die Vorgeschichte, ein gemeinsamer Eingangswert sagt dort wenig.
  const common = report && !sequence ? commonInFailures(report, level.inputs) : [];
  const show = (value: number, width: number) => formatValue(value, width, signed);

  const live: React.ReactNode[] = [
    !report ? (
      'Prüfe die Schaltung, dann findest du hier den ersten Fall.'
    ) : secret ? (
      'Stelle selbst Eingaben ein und vergleiche mit dem geheimen Baustein.'
    ) : fail && sequence ? (
      `Spiele den Ablauf nach bis Schritt ${report.rows.indexOf(fail) + 1}${fail.note ? ` („${fail.note}“)` : ''}.`
    ) : fail ? (
      <>
        Zum Beispiel bei {level.inputs.map((p, i) => `${p.name}=${show(fail.inputs[i], p.width)}`).join(', ')}.{' '}
        <button className="link" onClick={() => onPickRow(fail.inputs)}>
          Diesen Fall einstellen
        </button>
      </>
    ) : (
      'Kein falscher Fall in der letzten Prüfung.'
    ),
    report && !secret && fail ? (
      <>
        {cases(report.rows.length - failed.length)} richtig, {cases(failed.length)} falsch. Was haben die falschen
        gemeinsam?
        {common.length > 0 && (
          <details>
            <summary>Zeig es mir</summary>
            In allen falschen Fällen ist {common.map((c) => `${c.name} = ${c.value}`).join(' und ')}.
          </details>
        )}
      </>
    ) : null,
    null,
    <button className="link" onClick={onShowSignals}>
      Signalansicht einschalten
    </button>,
    report ? `Seit der letzten Prüfung: ${changes === 1 ? '1 Änderung' : `${changes} Änderungen`}.` : null,
    delta && !secret ? (
      <>
        Beim letzten Prüfen: {cases(delta.fixed)} repariert, {cases(delta.broken)} neu kaputt.
      </>
    ) : null,
    null,
  ];

  return (
    <details className="card debug" open={level.tag === 'Reparatur'}>
      <summary>Fehler suchen in 7 Schritten</summary>
      <ol>
        {DEBUG_STEPS.map((step, i) => (
          <li key={step.title}>
            <b>{step.title}.</b> <span className="muted">{step.text}</span>
            {live[i] && <div className="debug-live">{live[i]}</div>}
          </li>
        ))}
      </ol>
    </details>
  );
}
