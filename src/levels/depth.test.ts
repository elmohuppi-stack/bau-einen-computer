import { describe, expect, it } from 'vitest';
import { nandDepthOf, runLevel } from './check';
import { LEVELS, type Level } from './levels';
import { withLoans } from './loan';

const byId = (id: string) => LEVELS.find((l) => l.id === id)!;

describe('Schaltungstiefe', () => {
  it('ein NAND mit beiden Eingängen am selben Signal, also ein NOT, hat die Tiefe 1', () => {
    expect(nandDepthOf(byId('not').solution, withLoans())).toBe(1);
  });

  it('der Übertrag mit Gruppen ist flacher als der Ripple-Addierer aus Volladdierern', () => {
    const lib = withLoans();
    const ripple = nandDepthOf(byId('add4').solution, lib);
    const lookahead = nandDepthOf(byId('lookahead4').solution, lib);
    expect(ripple).toBe(22);
    expect(lookahead).toBe(18);
  });

  it('die Tiefgang-Aufgabe ist optional, lösbar und nur mit erlaubten Bausteinen', () => {
    const lib = withLoans();
    const l = byId('lookahead4');
    expect(l.optional).toBe(true);
    expect(l.tag).toBe('Tiefgang');
    const report = runLevel(l.solution, lib, l);
    expect(report.passed).toBe(true);
    expect(report.depth).toBe(18);
    const used = new Set(l.solution.nodes.filter((n) => n.kind === 'COMP').map((n) => n.type));
    for (const type of used) expect(l.palette).toContain(type);
  });

  it('wer die Grenze überschreitet, bekommt die Stufenzahl genannt', () => {
    const lib = withLoans();
    const strict: Level = { ...byId('lookahead4'), maxDepth: 10 };
    const report = runLevel(strict.solution, lib, strict);
    expect(report.passed).toBe(false);
    expect(report.problems.join(' ')).toContain('braucht 18 NAND-Stufen, erlaubt sind höchstens 10');
  });
});
