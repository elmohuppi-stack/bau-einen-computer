import { t } from '../i18n';
interface Row {
  inputs: number[];
  expected?: (number | null)[];
  actual: number[];
}

interface Props {
  inputs: string[];
  outputs: string[];
  rows: Row[];
  current: number[];
  onPick: (inputs: number[]) => void;
  showActual: boolean;
  hideExpected?: boolean;
}

/** Wahrheitstabelle für zwei 1-Bit-Eingänge als 2×2-Feld, Soll und Ist nebeneinander. */
export function TruthGrid({ inputs, outputs, rows, current, onPick, showActual, hideExpected }: Props) {
  const hasExpected = rows.some((r) => r.expected) && !hideExpected;
  const hasActual = showActual || !rows.some((r) => r.expected);
  const at = (a: number, b: number) => rows.find((r) => r.inputs[0] === a && r.inputs[1] === b);

  const grid = (title: string, output: number, kind: 'expected' | 'actual') => (
    <table className="truth grid">
      <caption>{title}</caption>
      <thead>
        <tr>
          <th />
          {[0, 1].map((b) => (
            <th key={b}>
              {inputs[1]}={b}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {[0, 1].map((a) => (
          <tr key={a}>
            <th>
              {inputs[0]}={a}
            </th>
            {[0, 1].map((b) => {
              const row = at(a, b);
              const value = kind === 'expected' ? row?.expected?.[output] : row?.actual[output];
              const want = row?.expected?.[output];
              const wrong = kind === 'actual' && hasExpected && want !== null && want !== undefined && value !== want;
              const here = current[0] === a && current[1] === b;
              return (
                <td
                  key={b}
                  className={`bit b${value ? 1 : 0} ${wrong ? 'wrong' : ''} ${here ? 'here' : ''}`}
                  onClick={() => onPick([a, b])}
                >
                  {value ?? '–'}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="truth-grids">
      {outputs.map((name, i) => (
        <div key={name} className="truth-pair">
          {hasExpected && grid(`${name}: ${t('Soll', 'expected')}`, i, 'expected')}
          {hasActual && grid(hasExpected ? `${name}: ${t('Ist', 'actual')}` : name, i, 'actual')}
        </div>
      ))}
    </div>
  );
}
