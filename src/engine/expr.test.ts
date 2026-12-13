import { describe, expect, it } from 'vitest';
import { compileExpr } from './expr';
import { maskOf } from './types';

describe('Ausdrücke', () => {
  it('rechnet mit Operatoren, Rangfolge und Ternary', () => {
    const f = (src: string, env: Record<string, number> = {}) => compileExpr(src)(env);
    expect(f('1 + 2 * 3')).toBe(7);
    expect(f('(a + b) >> 4', { a: 15, b: 1 })).toBe(1);
    expect(f('~a & 0xF', { a: 5 })).toBe(10);
    expect(f('a ^ b | 1', { a: 2, b: 3 })).toBe(1);
    expect(f('a == b ? 7 : 9', { a: 1, b: 1 })).toBe(7);
    expect(f('a - b', { a: 1, b: 3 }) & maskOf(4)).toBe(14);
    expect(() => f('a +')).toThrow();
    expect(() => f('a $ b')).toThrow();
    expect(() => f('x', {})).toThrow();
  });
});
