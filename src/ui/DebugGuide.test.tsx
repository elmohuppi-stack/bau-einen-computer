import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { runLevel } from '../levels/check';
import { startCircuit } from '../levels/builder';
import { LEVELS } from '../levels/levels';
import { withLoans } from '../levels/loan';
import { DebugGuide } from './DebugGuide';
import { TruthGrid } from './TruthGrid';

const render = (id: string) => {
  const level = LEVELS.find((l) => l.id === id)!;
  const report = runLevel(level.start ?? startCircuit(level), withLoans(), level);
  return renderToStaticMarkup(
    <DebugGuide
      level={level}
      report={report}
      delta={{ fixed: 1, broken: 0 }}
      changes={1}
      onPickRow={() => {}}
      onShowSignals={() => {}}
    />,
  );
};

describe('DebugGuide', () => {
  it('führt mit dem ersten falschen Fall durch sieben Schritte', () => {
    const html = render('repair-vote');
    expect(html.match(/<li>/g)).toHaveLength(7);
    expect(html).toContain('Diesen Fall einstellen');
    expect(html).toContain('1 Änderung.');
    expect(html).toContain('1 Fall repariert');
  });

  it('verrät im Rätsel weder falsche Fälle noch ihre Zahl', () => {
    const html = render('mystery');
    expect(html).not.toContain('Diesen Fall einstellen');
    expect(html).not.toContain('falsch.');
    expect(html).not.toContain('repariert');
  });
});

describe('TruthGrid', () => {
  const grid = (hideExpected: boolean) =>
    renderToStaticMarkup(
      <TruthGrid
        inputs={['a', 'b']}
        outputs={['out']}
        rows={[0, 1, 2, 3].map((i) => ({ inputs: [i >> 1, i & 1], expected: [1], actual: [0] }))}
        current={[0, 0]}
        onPick={() => {}}
        showActual
        hideExpected={hideExpected}
      />,
    );

  it('markiert abweichende Felder', () => {
    expect(grid(false)).toContain('wrong');
    expect(grid(false)).toContain('out: Soll');
  });

  it('zeigt im Rätsel weder Soll noch Markierung', () => {
    expect(grid(true)).not.toContain('wrong');
    expect(grid(true)).not.toContain('Soll');
  });
});
