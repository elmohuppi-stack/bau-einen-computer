/** Zahl eines Busses als Text. Mit Vorzeichen wird das oberste Bit im Zweierkomplement gelesen (1101 = −3). */
export function formatValue(value: number, width: number, signed: boolean): string {
  if (!signed || width < 2 || value < 2 ** (width - 1)) return String(value);
  return `−${2 ** width - value}`;
}
