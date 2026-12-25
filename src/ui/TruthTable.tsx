import { t } from '../i18n';
interface Row {
  inputs: number[];
  expected?: (number | null)[];
  actual: number[];
  ok?: boolean;
}

interface Props {
  inputs: string[];
  outputs: string[];
  rows: Row[];
  current: number[];
  onPick: (inputs: number[]) => void;
  /** Ist-Spalten und Häkchen zeigen (erst nach dem Prüfen). */
  showActual: boolean;
  /** Soll-Spalten verstecken (Rätselaufgaben). */
  hideExpected?: boolean;
  /** Darstellung eines Werts, z. B. mit Vorzeichen. */
  format?: (value: number, dir: 'i' | 'o', index: number) => string;
}

export function TruthTable({ inputs, outputs, rows, current, onPick, showActual, hideExpected, format }: Props) {
  const show = (v: number, dir: 'i' | 'o', i: number) => (format ? format(v, dir, i) : v);
  const hasExpected = rows.some((r) => r.expected) && !hideExpected;
  const hasActual = showActual || !rows.some((r) => r.expected);
  /** Auch die Farbe verrät Sollwerte: In Rätseln werden falsche Zeilen und Werte nicht markiert. */
  const markWrong = showActual && !hideExpected;
  const hasStatus = hasExpected && showActual;
  if (inputs.length === 0 && outputs.length === 0) {
    return (
      <p className="muted small">
        {t(
          'Füge Schalter und Lampen hinzu, um eine Wahrheitstabelle zu erhalten.',
          'Add switches and lamps to get a truth table.',
        )}
      </p>
    );
  }
  return (
    <div className="truth-scroll">
      <table className="truth">
        <thead>
          <tr>
            <th colSpan={inputs.length} className="grp">
              {t('Eingänge', 'Inputs')}
            </th>
            {hasExpected && (
              <th colSpan={outputs.length} className="grp">
                {t('Soll', 'Expected')}
              </th>
            )}
            {hasActual && (
              <th colSpan={outputs.length} className="grp">
                {hasExpected ? t('Ist', 'Actual') : t('Ausgänge', 'Outputs')}
              </th>
            )}
            {hasStatus && <th />}
          </tr>
          <tr>
            {inputs.map((l) => (
              <th key={`i${l}`}>{l}</th>
            ))}
            {hasExpected && outputs.map((l) => <th key={`e${l}`}>{l}</th>)}
            {hasActual && outputs.map((l) => <th key={`a${l}`}>{l}</th>)}
            {hasStatus && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => {
            const isCurrent = r.inputs.every((v, i) => v === current[i]);
            return (
              <tr
                key={ri}
                className={`${isCurrent ? 'current' : ''} ${markWrong && r.ok === false ? 'bad' : ''}`}
                onClick={() => onPick(r.inputs)}
                title={t('Klicken, um die Schalter so einzustellen', 'Click to set the switches like this')}
              >
                {r.inputs.map((v, i) => (
                  <td key={`i${i}`} className={`bit b${v === 0 ? 0 : 1}`}>
                    {show(v, 'i', i)}
                  </td>
                ))}
                {hasExpected &&
                  r.expected?.map((v, i) => (
                    <td key={`e${i}`} className={`bit b${v === 0 ? 0 : 1} sep${i === 0 ? ' first' : ''}`}>
                      {v === null ? '–' : show(v, 'o', i)}
                    </td>
                  ))}
                {hasActual &&
                  r.actual.map((v, i) => (
                    <td
                      key={`a${i}`}
                      className={`bit b${v === 0 ? 0 : 1} ${i === 0 ? 'first' : ''} ${markWrong && r.expected && r.expected[i] !== null && r.expected[i] !== v ? 'wrong' : ''}`}
                    >
                      {show(v, 'o', i)}
                    </td>
                  ))}
                {hasStatus && <td className="status">{r.ok ? '✓' : '✗'}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
