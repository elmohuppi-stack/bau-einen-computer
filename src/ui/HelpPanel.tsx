import { portLabel, t } from '../i18n';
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

const tiers = () => [
  t('Wo ist der Fehler?', 'Where is the fault?'),
  t('Hinweis zur Verbindung', 'Hint about the wiring'),
  t('Das Prinzip dahinter', 'The principle behind it'),
  t('Lösungsvorschlag', 'Sample solution'),
];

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
      items.push(
        <li key="osc">
          {t(
            'Die Schaltung schwingt: Ein Signal wird über eine Rückkopplung ständig umgekehrt.',
            'The circuit oscillates: a signal is inverted again and again through a feedback loop.',
          )}
        </li>,
      );
    const open: string[] = [];
    for (const n of circuit.nodes) {
      if (n.kind !== 'COMP') continue;
      const def = lib[n.type ?? ''];
      def?.inputs.forEach((pin, i) => {
        if (!circuit.wires.some((w) => w.to.node === n.id && w.to.pin === i))
          open.push(`${def.name} (${t('Eingang', 'input')} ${portLabel(pin.name)})`);
      });
    }
    if (open.length) {
      items.push(
        <li key="open">
          {t('Offene Eingänge (rot markiert, gelten als 0)', 'Open inputs (marked red, count as 0)')}: {open.join(', ')}
          .
        </li>,
      );
    }
    for (const prob of report.problems) items.push(<li key={prob}>{prob}</li>);
    const unconnected = level.outputs.filter((p) => !circuit.wires.some((w) => w.to.node === `out_${p.name}`));
    if (unconnected.length)
      items.push(
        <li key="out">
          {t('Nicht angeschlossen: Ausgang', 'Not connected: output')}{' '}
          {unconnected.map((p) => portLabel(p.name)).join(', ')}.
        </li>,
      );
    if (!checked) {
      items.push(
        <li key="check">
          {t(
            'Prüfe deine Schaltung, dann siehst du, wo sie noch abweicht.',
            'Check your circuit, then you will see where it still differs.',
          )}
        </li>,
      );
    } else if (!level.hideExpected) {
      for (const d of diagnose(report, level, signed)) items.push(<li key={d}>{d}</li>);
      const fail = report.rows.find((r) => !r.ok);
      if (fail) {
        const ins = level.inputs
          .map((p, i) => `${portLabel(p.name)}=${formatValue(fail.inputs[i], p.width, signed)}`)
          .join(', ');
        const wrong = level.outputs
          .map((p, i) =>
            fail.expected[i] !== null && fail.expected[i] !== fail.actual[i]
              ? t(
                  `${p.name} sollte ${formatValue(fail.expected[i]!, p.width, signed)} sein, ist aber ${formatValue(fail.actual[i], p.width, signed)}`,
                  `${portLabel(p.name)} should be ${formatValue(fail.expected[i]!, p.width, signed)} but is ${formatValue(fail.actual[i], p.width, signed)}`,
                )
              : null,
          )
          .filter(Boolean)
          .join('; ');
        items.push(
          <li key="row">
            {fail.note ? (
              <>{t(`Schritt „${fail.note}“:`, `Step “${fail.note}”:`)} </>
            ) : (
              <>
                {t('Bei', 'For')} <b>{ins}</b>:{' '}
              </>
            )}
            {wrong}.{' '}
            {report.kind === 'seq' ? (
              t(
                'Spiele die Schritte bis dorthin nach und sieh in der Signalansicht zu.',
                'Replay the steps up to there and watch in the signal view.',
              )
            ) : (
              <>
                <button className="link" onClick={() => onPickRow(fail.inputs)}>
                  {t('Schalter so einstellen', 'Set the switches like this')}
                </button>{' '}
                {t(
                  'und dem Signal Schritt für Schritt folgen – die Signalansicht zeigt dir jeden Wert.',
                  'and follow the signal step by step – the signal view shows you every value.',
                )}
              </>
            )}
          </li>,
        );
      }
    } else if (report.rows.some((r) => !r.ok)) {
      items.push(
        <li key="row">
          {t(
            'Mindestens eine Eingangskombination stimmt noch nicht. Die Sollwerte bleiben im Rätsel verborgen – vergleiche deine beobachteten Ausgänge mit deiner Schaltung.',
            'At least one input combination is still wrong. In the puzzle the expected values stay hidden – compare the outputs you observe with your circuit.',
          )}
        </li>,
      );
    }
    if (items.length === 0) items.push(<li key="ok">{t('Keine Fehler gefunden.', 'No faults found.')}</li>);
    return <ul>{items}</ul>;
  };

  return (
    <div className="card help">
      <h3>{t('Hilfe', 'Help')}</h3>
      {tier === 0 && (
        <p className="muted small">
          {t(
            'Steckst du fest? Die Hilfe kommt in Stufen – nimm nur so viel, wie du brauchst.',
            'Stuck? Help comes in stages – take only as much as you need.',
          )}
        </p>
      )}
      {tier >= 1 && (
        <div className="tier">
          <h4>1 · {tiers()[0]}</h4>
          {diagnosis()}
        </div>
      )}
      {tier >= 2 && (
        <div className="tier">
          <h4>2 · {tiers()[1]}</h4>
          <p>{level.hint}</p>
        </div>
      )}
      {tier >= 3 && (
        <div className="tier">
          <h4>3 · {tiers()[2]}</h4>
          <p>
            {level.hideExpected && !completed
              ? t(
                  'Das Prinzip bleibt im Rätsel verborgen. Beobachte weiter, was der geheime Baustein tut, und vergleiche die Ausgänge.',
                  'The principle stays hidden in the puzzle. Keep watching what the secret part does and compare the outputs.',
                )
              : level.principle}
          </p>
        </div>
      )}
      {tier >= 4 && (
        <div className="tier">
          <h4>4 · {tiers()[3]}</h4>
          <p>
            {t(
              'Du kannst eine Musterlösung laden. Deine aktuelle Schaltung lässt sich mit ↶ wiederherstellen.',
              'You can load a sample solution. ↶ brings back your current circuit.',
            )}{' '}
            {solvedAlone
              ? t(
                  'Du hast die Aufgabe schon selbst gelöst, das bleibt so.',
                  'You have already solved this task yourself, and that stays.',
                )
              : t(
                  'Die Aufgabe zählt dann als „mit Lösung“ gelöst; erst wenn du neu beginnst und sie ohne geladene Lösung schaffst, gilt sie als eigenständig gelöst.',
                  'The task then counts as solved “with solution”; only if you start over and manage it without loading it does it count as solved on your own.',
                )}
          </p>
          <button
            onClick={() => {
              const confirmed =
                typeof window === 'undefined' ||
                window.confirm(
                  solvedAlone
                    ? t('Möchtest du die Musterlösung sehen?', 'Do you want to see the sample solution?')
                    : t(
                        'Möchtest du die Musterlösung sehen? Die Aufgabe wird dann als „mit Lösung“ markiert.',
                        'Do you want to see the sample solution? The task will then be marked “with solution”.',
                      ),
                );
              if (confirmed) onLoadSolution();
            }}
          >
            {t('Lösung laden', 'Load solution')}
          </button>
        </div>
      )}
      {tier < 4 && (
        <>
          <button className="ghost wide" onClick={() => setTier(tier + 1)} disabled={tier + 1 >= 2 && !attempted}>
            {tier + 1 >= 2 && !attempted
              ? t('Erst die Schaltung prüfen', 'Check the circuit first')
              : tier === 0
                ? t('Hilfe anzeigen', 'Show help')
                : t('Nächste Stufe', 'Next stage') + `: ${tiers()[tier]}`}
          </button>
          {tier + 1 >= 2 && !attempted && (
            <p className="muted small">
              {t(
                'Prüfe zuerst deine Schaltung – danach werden die nächsten Hilfestufen freigeschaltet.',
                'Check your circuit first – then the next stages of help unlock.',
              )}
            </p>
          )}
        </>
      )}
    </div>
  );
}
