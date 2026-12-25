import { t as tr } from '../i18n';
/**
 * Kleiner, sicherer Ausdrucksrechner für Sollwerte von Aufgaben, z. B. "(a + b + cin) >> 4".
 * Aufgaben bleiben damit reine Daten (Strings) statt Code. Unterstützt Zahlen (dezimal, 0x.., 0b..),
 * Namen von Anschlüssen, ( ) sowie ~ ! - (unär) und * / % + - << >> < <= > >= == != & ^ | ?:
 * Die Rechnung läuft mit ganzen Zahlen; das Ergebnis wird danach auf die Breite des Ausgangs gekürzt.
 */
export type ExprFn = (env: Record<string, number>) => number;

const TOKEN = /\s*(0x[0-9a-fA-F]+|0b[01]+|\d+|[A-Za-z_][A-Za-z_0-9]*|<<|>>|<=|>=|==|!=|[-+*/%&|^~!?:()<>])/y;

const BINARY: Record<string, [number, (a: number, b: number) => number]> = {
  '|': [1, (a, b) => a | b],
  '^': [2, (a, b) => a ^ b],
  '&': [3, (a, b) => a & b],
  '==': [4, (a, b) => +(a === b)],
  '!=': [4, (a, b) => +(a !== b)],
  '<': [5, (a, b) => +(a < b)],
  '<=': [5, (a, b) => +(a <= b)],
  '>': [5, (a, b) => +(a > b)],
  '>=': [5, (a, b) => +(a >= b)],
  '<<': [6, (a, b) => a << b],
  '>>': [6, (a, b) => a >> b],
  '+': [7, (a, b) => a + b],
  '-': [7, (a, b) => a - b],
  '*': [8, (a, b) => a * b],
  '/': [8, (a, b) => (b === 0 ? 0 : Math.trunc(a / b))],
  '%': [8, (a, b) => (b === 0 ? 0 : a % b)],
};

const cache = new Map<string, ExprFn>();

export function compileExpr(src: string): ExprFn {
  const hit = cache.get(src);
  if (hit) return hit;

  const tokens: string[] = [];
  TOKEN.lastIndex = 0;
  let pos = 0;
  while (pos < src.length) {
    TOKEN.lastIndex = pos;
    const m = TOKEN.exec(src);
    if (!m) {
      if (src.slice(pos).trim() === '') break;
      throw new Error(
        tr(`Ungültiges Zeichen in „${src}“ bei Position ${pos}`, `Invalid character in “${src}” at position ${pos}`),
      );
    }
    tokens.push(m[1]);
    pos = TOKEN.lastIndex;
  }

  let p = 0;
  const peek = () => tokens[p];
  const next = () => tokens[p++];

  const primary = (): ExprFn => {
    const t = next();
    if (t === undefined)
      throw new Error(tr(`Ausdruck „${src}“ ist unvollständig`, `Expression “${src}” is incomplete`));
    if (t === '(') {
      const e = ternary();
      if (next() !== ')') throw new Error(tr(`Fehlende Klammer in „${src}“`, `Missing bracket in “${src}”`));
      return e;
    }
    if (/^(0x|0b|\d)/.test(t)) {
      const n = Number(t);
      return () => n;
    }
    if (/^[A-Za-z_]/.test(t)) {
      return (env) => {
        const v = env[t];
        if (v === undefined)
          throw new Error(tr(`Unbekannte Größe „${t}“ in „${src}“`, `Unknown quantity “${t}” in “${src}”`));
        return v;
      };
    }
    throw new Error(tr(`Unerwartetes „${t}“ in „${src}“`, `Unexpected “${t}” in “${src}”`));
  };

  const unary = (): ExprFn => {
    const t = peek();
    if (t === '~' || t === '-' || t === '!') {
      next();
      const e = unary();
      if (t === '~') return (env) => ~e(env);
      if (t === '-') return (env) => -e(env);
      return (env) => +!e(env);
    }
    return primary();
  };

  const binary = (min: number): ExprFn => {
    let left = unary();
    for (;;) {
      const op = peek();
      const spec = op === undefined ? undefined : BINARY[op];
      if (!spec || spec[0] < min) return left;
      next();
      const right = binary(spec[0] + 1);
      const f = spec[1];
      const l = left;
      left = (env) => f(l(env), right(env));
    }
  };

  const ternary = (): ExprFn => {
    const cond = binary(1);
    if (peek() !== '?') return cond;
    next();
    const a = ternary();
    if (next() !== ':') throw new Error(tr(`Fehlender „:“ in „${src}“`, `Missing “:” in “${src}”`));
    const b = ternary();
    return (env) => (cond(env) ? a(env) : b(env));
  };

  const fn = ternary();
  if (p < tokens.length)
    throw new Error(tr(`Unerwartetes „${tokens[p]}“ in „${src}“`, `Unexpected “${tokens[p]}” in “${src}”`));
  cache.set(src, fn);
  return fn;
}
