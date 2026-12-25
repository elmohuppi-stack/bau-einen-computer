import { portLabel, t } from '../i18n';
import { formatValue } from '../engine/format';
import type { TestReport } from '../engine/validate';
import { commonInFailures } from '../levels/debug';
import type { Level } from '../levels/levels';
import { debugSteps } from '../levels/methods';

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

const cases = (n: number) => (n === 1 ? t('1 Fall', '1 case') : t(`${n} Fälle`, `${n} cases`));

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
      t(
        'Prüfe die Schaltung, dann findest du hier den ersten Fall.',
        'Check the circuit, then you will find the first case here.',
      )
    ) : secret ? (
      t(
        'Stelle selbst Eingaben ein und vergleiche mit dem geheimen Baustein.',
        'Set inputs yourself and compare with the secret part.',
      )
    ) : fail && sequence ? (
      t('Spiele den Ablauf nach bis Schritt', 'Replay the sequence up to step') +
      ` ${report.rows.indexOf(fail) + 1}${fail.note ? t(` („${fail.note}“)`, ` (“${fail.note}”)`) : ''}.`
    ) : fail ? (
      <>
        {t('Zum Beispiel bei', 'For example at')}{' '}
        {level.inputs.map((p, i) => `${portLabel(p.name)}=${show(fail.inputs[i], p.width)}`).join(', ')}.{' '}
        <button className="link" onClick={() => onPickRow(fail.inputs)}>
          {t('Diesen Fall einstellen', 'Set this case')}
        </button>
      </>
    ) : (
      t('Kein falscher Fall in der letzten Prüfung.', 'No wrong case in the last check.')
    ),
    report && !secret && fail ? (
      <>
        {cases(report.rows.length - failed.length)} {t('richtig', 'right')}, {cases(failed.length)}{' '}
        {t('falsch', 'wrong')}. {t('Was haben die falschen gemeinsam?', 'What do the wrong ones have in common?')}
        {common.length > 0 && (
          <details>
            <summary>{t('Zeig es mir', 'Show me')}</summary>
            {t('In allen falschen Fällen ist', 'In all wrong cases')}{' '}
            {common.map((c) => `${portLabel(c.name)} = ${c.value}`).join(t(' und ', ' and '))}.
          </details>
        )}
      </>
    ) : null,
    null,
    <button className="link" onClick={onShowSignals}>
      {t('Signalansicht einschalten', 'Turn on signal view')}
    </button>,
    report
      ? t(
          `Seit der letzten Prüfung: ${changes === 1 ? '1 Änderung' : `${changes} Änderungen`}.`,
          `Since the last check: ${changes === 1 ? '1 change' : `${changes} changes`}.`,
        )
      : null,
    delta && !secret ? (
      <>
        {t('Beim letzten Prüfen', 'At the last check')}: {cases(delta.fixed)} {t('repariert', 'fixed')},{' '}
        {cases(delta.broken)} {t('neu kaputt', 'newly broken')}.
      </>
    ) : null,
    null,
  ];

  return (
    <details className="card debug" open={level.tag === t('Reparatur', 'Repair')}>
      <summary>{t('Fehler suchen in 7 Schritten', 'Debugging in 7 steps')}</summary>
      <ol>
        {debugSteps().map((step, i) => (
          <li key={step.title}>
            <b>{step.title}.</b> <span className="muted">{step.text}</span>
            {live[i] && <div className="debug-live">{live[i]}</div>}
          </li>
        ))}
      </ol>
    </details>
  );
}
