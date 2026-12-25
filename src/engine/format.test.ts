import { expect, it } from 'vitest';
import { formatValue } from './format';

it('liest Busse wahlweise im Zweierkomplement', () => {
  expect([0, 7, 8, 13, 15].map((v) => formatValue(v, 4, true))).toEqual(['0', '7', '−8', '−3', '−1']);
  expect(formatValue(13, 4, false)).toBe('13');
  expect(formatValue(1, 1, true)).toBe('1');
  expect(formatValue(0x8000, 16, true)).toBe('−32768');
});
