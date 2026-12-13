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
}

export function TruthTable({ inputs, outputs, rows, current, onPick, showActual, hideExpected }: Props) {
  const hasExpected = rows.some((r) => r.expected) && !hideExpected;
  const hasActual = showActual || !rows.some((r) => r.expected);
  const hasStatus = hasExpected && showActual;
  if (inputs.length === 0 && outputs.length === 0) {
    return <p className="muted small">Füge Schalter und Lampen hinzu, um eine Wahrheitstabelle zu erhalten.</p>;
  }
  return (
    <div className="truth-scroll">
      <table className="truth">
        <thead>
          <tr>
            <th colSpan={inputs.length} className="grp">
              Eingänge
            </th>
            {hasExpected && (
              <th colSpan={outputs.length} className="grp">
                Soll
              </th>
            )}
            {hasActual && (
              <th colSpan={outputs.length} className="grp">
                {hasExpected ? 'Ist' : 'Ausgänge'}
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
                className={`${isCurrent ? 'current' : ''} ${showActual && r.ok === false ? 'bad' : ''}`}
                onClick={() => onPick(r.inputs)}
                title="Klicken, um die Schalter so einzustellen"
              >
                {r.inputs.map((v, i) => (
                  <td key={`i${i}`} className={`bit b${v === 0 ? 0 : 1}`}>
                    {v}
                  </td>
                ))}
                {hasExpected &&
                  r.expected?.map((v, i) => (
                    <td key={`e${i}`} className={`bit b${v === 0 ? 0 : 1} sep${i === 0 ? ' first' : ''}`}>
                      {v === null ? '–' : v}
                    </td>
                  ))}
                {hasActual &&
                  r.actual.map((v, i) => (
                    <td
                      key={`a${i}`}
                      className={`bit b${v === 0 ? 0 : 1} ${i === 0 ? 'first' : ''} ${showActual && r.expected && r.expected[i] !== null && r.expected[i] !== v ? 'wrong' : ''}`}
                    >
                      {v}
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
