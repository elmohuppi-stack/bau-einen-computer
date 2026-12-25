import { t } from '../i18n';
interface Row {
  inputs: number[];
  expected: (number | null)[];
  actual: number[];
  ok: boolean;
  note?: string;
  clock?: boolean;
}

interface Props {
  inputs: string[];
  outputs: string[];
  rows: Row[];
  /** Ist-Spalten erst nach dem Prüfen. */
  showActual: boolean;
  format: (value: number, dir: 'i' | 'o', index: number) => string;
}

/** Testablauf für Schaltungen mit Gedächtnis: Die Zeilen gelten nacheinander, die Reihenfolge zählt. */
export function SeqTable({ inputs, outputs, rows, showActual, format }: Props) {
  // Der Takt hat eine eigene Spalte; der Ruhewert von clk wäre immer 0.
  const shown = inputs.map((name, i) => ({ name, i })).filter((p) => p.name !== 'clk');
  const clocked = inputs.includes('clk');
  return (
    <div className="truth-scroll">
      <table className="truth">
        <thead>
          <tr>
            <th>{t('Schritt', 'Step')}</th>
            {shown.map((p) => (
              <th key={p.name}>{p.name}</th>
            ))}
            {clocked && <th>{t('Takt', 'Clock')}</th>}
            {outputs.map((name) => (
              <th key={name}>
                {name} {t('Soll', 'exp.')}
              </th>
            ))}
            {showActual &&
              outputs.map((name) => (
                <th key={name}>
                  {name} {t('Ist', 'got')}
                </th>
              ))}
            {showActual && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, n) => (
            <tr key={n} className={showActual && !r.ok ? 'bad' : ''} title={r.note}>
              <td>{n + 1}</td>
              {shown.map((p) => (
                <td key={p.name} className={`bit b${r.inputs[p.i] ? 1 : 0}`}>
                  {format(r.inputs[p.i], 'i', p.i)}
                </td>
              ))}
              {clocked && <td>{r.clock ? '⏱' : ''}</td>}
              {r.expected.map((v, i) => (
                <td key={i} className={`bit b${v ? 1 : 0} sep`}>
                  {v === null ? '–' : format(v, 'o', i)}
                </td>
              ))}
              {showActual &&
                r.actual.map((v, i) => (
                  <td
                    key={i}
                    className={`bit b${v ? 1 : 0} ${r.expected[i] !== null && r.expected[i] !== v ? 'wrong' : ''}`}
                  >
                    {format(v, 'o', i)}
                  </td>
                ))}
              {showActual && <td className="status">{r.ok ? '✓' : '✗'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
