import { describe, expect, it } from 'vitest';
import { compile } from './compile';
import { PRIMITIVE_DEFS } from './primitives';
import { bits, bus, type Circuit } from './types';
import { inputVectors, runSpec, type SeqStep, type Spec } from './validate';

const wireCircuit = (): Circuit => ({
  nodes: [
    { id: 'a', kind: 'INPUT', label: 'a', x: 0, y: 0 },
    { id: 'o', kind: 'OUTPUT', label: 'o', x: 100, y: 0 },
  ],
  wires: [{ id: 'w', from: { node: 'a', pin: 0 }, to: { node: 'o', pin: 0 } }],
});

const compiled = () => compile(wireCircuit(), PRIMITIVE_DEFS);

describe('Testvektoren', () => {
  it('prüft kleine Schaltungen vollständig, große mit Randfällen und Stichproben', () => {
    const small = inputVectors([...bits('a', 'b', 'c')]);
    expect(small.exhaustive).toBe(true);
    expect(small.vectors.length).toBe(8);
    expect(small.vectors[1]).toEqual([0, 0, 1]);

    const big = inputVectors([bus('a', 16), bus('b', 16), ...bits('cin')]);
    expect(big.exhaustive).toBe(false);
    expect(big.vectors.length).toBeGreaterThan(300);
    expect(big.vectors).toContainEqual([0xffff, 0xffff, 1]);
    expect(big.vectors).toContainEqual([0, 0, 0]);
    expect(inputVectors([bus('a', 16), bus('b', 16), ...bits('cin')]).vectors).toEqual(big.vectors);
  });
});

describe('Fehlerhafte Spezifikationen', () => {
  it('meldet einen fehlenden Ausdruck als Problem statt zu werfen', () => {
    const report = runSpec(compiled(), bits('a'), bits('o'), { type: 'expr', outputs: {} });
    expect(report.passed).toBe(false);
    expect(report.rows).toEqual([]);
    expect(report.problems.join(' ')).toContain('fehlerhaft');
    expect(report.problems.join(' ')).toContain('„o“');
  });

  it('meldet einen Syntaxfehler im Ausdruck', () => {
    const report = runSpec(compiled(), bits('a'), bits('o'), { type: 'expr', outputs: { o: 'a $' } });
    expect(report.passed).toBe(false);
    expect(report.problems.join(' ')).toContain('fehlerhaft');
  });

  it('meldet eine unbekannte Größe im Ausdruck', () => {
    const report = runSpec(compiled(), bits('a'), bits('o'), { type: 'expr', outputs: { o: 'b' } });
    expect(report.passed).toBe(false);
    expect(report.problems.join(' ')).toContain('Unbekannte Größe');
  });

  it('meldet einen fehlenden Testablauf', () => {
    const spec = { type: 'seq', steps: null } as unknown as Spec;
    const report = runSpec(compiled(), bits('a'), bits('o'), spec);
    expect(report.passed).toBe(false);
    expect(report.problems.join(' ')).toContain('Testablauf');
  });

  it('meldet einen ungültigen Schritt im Testablauf', () => {
    const spec: Spec = { type: 'seq', steps: [null as unknown as SeqStep] };
    const report = runSpec(compiled(), bits('a'), bits('o'), spec);
    expect(report.passed).toBe(false);
    expect(report.problems.join(' ')).toContain('ungültigen Schritt');
  });

  it('eine gültige Spezifikation besteht weiterhin', () => {
    const report = runSpec(compiled(), bits('a'), bits('o'), { type: 'expr', outputs: { o: 'a' } });
    expect(report.problems).toEqual([]);
    expect(report.passed).toBe(true);
  });
});
