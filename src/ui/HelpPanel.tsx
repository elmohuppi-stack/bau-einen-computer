import { formatValue } from '../engine/format';
import type { Circuit, Library } from '../engine/types';
import type { TestReport } from '../engine/validate';
import { diagnose } from '../levels/diagnose';
import type { Level } from '../levels/levels';

interface Props {
  level: Level;
  tier: number;
  setTier: (t: number) => void;
  report: TestReport;
  circuit: Circuit;
  lib: Library;
  stable: boolean;
  /** Wurde in dieser Aufgabe schon mindestens einmal geprüft? */
  attempted: boolean;
  /** Gehört `report` zu einer gerade geprüften Schaltung? Vorher werden keine Sollwerte genannt. */
  checked: boolean;
  /** Aufgabe schon gelöst: Dann darf auch beim Rätsel das Prinzip erscheinen. */
  completed?: boolean;
  signed?: boolean;
  /** Schon eigenständig gelöst: Die Musterlösung ändert dann nichts am Status. */
  solvedAlone?: boolean;
  onPickRow: (row: number[]) => void;
  onLoadSolution: () => void;
}

const TIERS = ['Wo ist der Fehler?', 'Hinweis zur Verbindung', 'Das Prinzip dahinter', 'Lösungsvorschlag'];

/** Abgestufte Hilfe: erst Diagnose, dann Hinweis, dann Prinzip, zuletzt die Lösung. */
export function HelpPanel({
  level,
  tier,
  setTier,
  report,
  circuit,
  lib,
  stable,
  attempted,
  checked,
  completed,
  signed = false,
  solvedAlone,
  onPickRow,
  onLoadSolution,
}: Props) {
  const diagnosis = () => {
    const items: React.ReactNode[] = [];
    if (!stable)
      items.push(<li key="osc">Die Schaltung schwingt: Ein Signal wird über eine Rückkopplung ständig umgekehrt.</li>);
    const open: string[] = [];
    for (const n of circuit.nodes) {
      if (n.kind !== 'COMP') continue;
      const def = lib[n.type ?? ''];
      def?.inputs.forEach((pin, i) => {
        if (!circuit.wires.some((w) => w.to.node === n.id && w.to.pin === i))
          open.push(`${def.name} (Eingang ${pin.name})`);
      });
    }
    if (open.length) {
      items.push(<li key="open">Offene Eingänge (rot markiert, gelten als 0): {open.join(', ')}.</li>);
    }
    for (const prob of report.problems) items.push(<li key={prob}>{prob}</li>);
    const unconnected = level.outputs.filter((p) => !circuit.wires.some((w) => w.to.node === `out_${p.name}`));
    if (unconnected.length)
      items.push(<li key="out">Nicht angeschlossen: Ausgang {unconnected.map((p) => p.name).join(', ')}.</li>);
    if (!checked) {
      items.push(<li key="check">Prüfe deine Schaltung, dann siehst du, wo sie noch abweicht.</li>);
    } else if (!level.hideExpected) {
      for (const d of diagnose(report, level, signed)) items.push(<li key={d}>{d}</li>);
      const fail = report.rows.find((r) => !r.ok);
      if (fail) {
        const ins = level.inputs.map((p, i) => `${p.name}=${formatValue(fail.inputs[i], p.width, signed)}`).join(', ');
        const wrong = level.outputs
          .map((p, i) =>
            fail.expected[i] !== null && fail.expected[i] !== fail.actual[i]
              ? `${p.name} sollte ${formatValue(fail.expected[i]!, p.width, signed)} sein, ist aber ${formatValue(fail.actual[i], p.width, signed)}`
              : null,
          )
          .filter(Boolean)
          .join('; ');
        items.push(
          <li key="row">
            {fail.note ? (
              <>Schritt „{fail.note}“: </>
            ) : (
              <>
                Bei <b>{ins}</b>:{' '}
              </>
            )}
            {wrong}.{' '}
            {report.kind === 'seq' ? (
              'Spiele die Schritte bis dorthin nach und sieh in der Signalansicht zu.'
            ) : (
              <>
                <button className="link" onClick={() => onPickRow(fail.inputs)}>
                  Schalter so einstellen
                </button>{' '}
                und dem Signal Schritt für Schritt folgen – die Signalansicht zeigt dir jeden Wert.
              </>
            )}
          </li>,
        );
      }
    } else if (report.rows.some((r) => !r.ok)) {
      items.push(
        <li key="row">
          Mindestens eine Eingangskombination stimmt noch nicht. Die Sollwerte bleiben im Rätsel verborgen – vergleiche
          deine beobachteten Ausgänge mit deiner Schaltung.
        </li>,
      );
    }
    if (items.length === 0) items.push(<li key="ok">Keine Fehler gefunden.</li>);
    return <ul>{items}</ul>;
  };

  return (
    <div className="card help">
      <h3>Hilfe</h3>
      {tier === 0 && (
        <p className="muted small">Steckst du fest? Die Hilfe kommt in Stufen – nimm nur so viel, wie du brauchst.</p>
      )}
      {tier >= 1 && (
        <div className="tier">
          <h4>1 · {TIERS[0]}</h4>
          {diagnosis()}
        </div>
      )}
      {tier >= 2 && (
        <div className="tier">
          <h4>2 · {TIERS[1]}</h4>
          <p>{level.hint}</p>
        </div>
      )}
      {tier >= 3 && (
        <div className="tier">
          <h4>3 · {TIERS[2]}</h4>
          <p>
            {level.hideExpected && !completed
              ? 'Das Prinzip bleibt im Rätsel verborgen. Beobachte weiter, was der geheime Baustein tut, und vergleiche die Ausgänge.'
              : level.principle}
          </p>
        </div>
      )}
      {tier >= 4 && (
        <div className="tier">
          <h4>4 · {TIERS[3]}</h4>
          <p>
            Du kannst eine Musterlösung laden. Deine aktuelle Schaltung lässt sich mit ↶ wiederherstellen.{' '}
            {solvedAlone
              ? 'Du hast die Aufgabe schon selbst gelöst, das bleibt so.'
              : 'Die Aufgabe zählt dann als „mit Lösung“ gelöst; erst wenn du neu beginnst und sie ohne geladene Lösung schaffst, gilt sie als eigenständig gelöst.'}
          </p>
          <button
            onClick={() => {
              const confirmed =
                typeof window === 'undefined' ||
                window.confirm(
                  solvedAlone
                    ? 'Möchtest du die Musterlösung sehen?'
                    : 'Möchtest du die Musterlösung sehen? Die Aufgabe wird dann als „mit Lösung“ markiert.',
                );
              if (confirmed) onLoadSolution();
            }}
          >
            Lösung laden
          </button>
        </div>
      )}
      {tier < 4 && (
        <>
          <button className="ghost wide" onClick={() => setTier(tier + 1)} disabled={tier + 1 >= 2 && !attempted}>
            {tier + 1 >= 2 && !attempted
              ? 'Erst die Schaltung prüfen'
              : tier === 0
                ? 'Hilfe anzeigen'
                : `Nächste Stufe: ${TIERS[tier]}`}
          </button>
          {tier + 1 >= 2 && !attempted && (
            <p className="muted small">
              Prüfe zuerst deine Schaltung – danach werden die nächsten Hilfestufen freigeschaltet.
            </p>
          )}
        </>
      )}
    </div>
  );
}
