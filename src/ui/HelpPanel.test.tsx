import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PRIMITIVE_DEFS } from '../engine/primitives';
import type { Circuit } from '../engine/types';
import { runLevel } from '../levels/check';
import { LEVELS } from '../levels/levels';
import { HelpPanel } from './HelpPanel';

function renderHelp(levelId: string, attempted: boolean, tier = 1, completed = false): string {
  const level = LEVELS.find((l) => l.id === levelId)!;
  const circuit: Circuit = { nodes: level.solution.nodes.filter((n) => n.kind !== 'COMP'), wires: [] };
  const report = runLevel(circuit, PRIMITIVE_DEFS, level);
  return renderToStaticMarkup(
    <HelpPanel
      level={level}
      tier={tier}
      setTier={() => {}}
      report={report}
      circuit={circuit}
      lib={PRIMITIVE_DEFS}
      stable
      attempted={attempted}
      checked={attempted}
      completed={completed}
      onPickRow={() => {}}
      onLoadSolution={() => {}}
    />,
  );
}

describe('HelpPanel', () => {
  it('verrät bei hideExpected keine Sollwerte', () => {
    const html = renderHelp('mystery', true);
    expect(html).not.toContain('sollte');
    expect(html).toContain('Sollwerte bleiben im Rätsel verborgen');
  });

  it('verrät bei hideExpected auch das Prinzip nicht', () => {
    const html = renderHelp('mystery', true, 3);
    expect(html).not.toContain('Multiplexer');
    expect(html).toContain('Das Prinzip bleibt im Rätsel verborgen');
  });

  it('erklärt das Prinzip des Rätsels, sobald es gelöst ist', () => {
    expect(renderHelp('mystery', true, 3, true)).toContain('Multiplexer');
  });

  it('nennt vor dem Prüfen keine Sollwerte, aber fehlende Anschlüsse', () => {
    const html = renderHelp('xor', false);
    expect(html).not.toContain('sollte');
    expect(html).not.toContain('zeigt immer');
    expect(html).toContain('Nicht angeschlossen');
  });

  it('nennt bei normalen Aufgaben den erwarteten Wert', () => {
    const html = renderHelp('xor', true);
    expect(html).toContain('sollte');
  });

  it('sperrt tiefere Hilfestufen bis zum ersten Prüfen', () => {
    const html = renderHelp('xor', false);
    expect(html).toContain('Erst die Schaltung prüfen');
    expect(html).not.toContain('Nächste Stufe');
  });

  it('gibt nach einem Versuch die nächste Stufe frei', () => {
    const html = renderHelp('xor', true);
    expect(html).not.toContain('Erst die Schaltung prüfen');
    expect(html).toContain('Nächste Stufe: Hinweis zur Verbindung');
  });
});
