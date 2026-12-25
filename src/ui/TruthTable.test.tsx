import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TruthTable } from './TruthTable';

const render = (expected: number, hideExpected: boolean) =>
  renderToStaticMarkup(
    <TruthTable
      inputs={['a']}
      outputs={['out']}
      rows={[{ inputs: [1], expected: [expected], actual: [0], ok: expected === 0 }]}
      current={[0]}
      onPick={() => {}}
      showActual
      hideExpected={hideExpected}
    />,
  );

describe('TruthTable', () => {
  it('sieht im Rätsel bei richtigem und falschem Wert gleich aus', () => {
    expect(render(1, true)).toBe(render(0, true));
  });

  it('markiert falsche Werte in normalen Aufgaben', () => {
    expect(render(1, false)).toContain('wrong');
  });
});
