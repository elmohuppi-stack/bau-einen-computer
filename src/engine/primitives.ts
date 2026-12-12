import { maskOf, type ComponentDef } from './types';

/**
 * Elementare Bausteine:
 *  - NAND: Aus ihm baut der Spieler alle Gatter selbst.
 *  - DFF: das D-Flip-Flop als zweiter Grundbaustein (für die sequenzielle Logik).
 *  - Teiler/Bündler: reine Verdrahtung, um Busse in einzelne Bits zu zerlegen und wieder zusammenzufügen.
 */
export interface Primitive {
  def: ComponentDef;
  /** Kombinatorische Funktion. Fehlt bei sequenziellen Bausteinen (werden vom Simulator behandelt). */
  fn?: (ins: number[]) => number[];
}

const one = (name: string) => ({ name, width: 1 });

const NAND: Primitive = {
  def: {
    id: 'NAND',
    name: 'NAND',
    symbol: '&',
    primitive: true,
    description: 'Das Grundgatter: Der Ausgang ist nur dann 0, wenn beide Eingänge 1 sind.',
    inputs: [one('a'), one('b')],
    outputs: [one('out')],
  },
  fn: (i) => [i[0] & i[1] ? 0 : 1],
};

const DFF: Primitive = {
  def: {
    id: 'DFF',
    name: 'D-Flip-Flop',
    symbol: 'DFF',
    primitive: true,
    sequential: true,
    description: 'Speichert 1 Bit: Bei jeder steigenden Taktflanke (clk 0→1) übernimmt q den Wert von d.',
    inputs: [one('d'), one('clk')],
    outputs: [one('q')],
  },
};

export const splitId = (width: number, chunk: number) => `SPLIT:${width}:${chunk}`;
export const mergeId = (width: number, chunk: number) => `MERGE:${width}:${chunk}`;

function splitter(width: number, chunk: number): Primitive {
  const parts = width / chunk;
  const m = maskOf(chunk);
  return {
    def: {
      id: splitId(width, chunk),
      name: chunk === 1 ? `Teiler ${width}` : `Teiler ${width}→${parts}×${chunk}`,
      symbol: 'Teil',
      primitive: true,
      description: `Zerlegt einen ${width}-Bit-Bus in ${parts} Teile zu je ${chunk} Bit (niederwertigstes Teil zuerst).`,
      inputs: [{ name: 'in', width }],
      outputs: Array.from({ length: parts }, (_, i) => ({ name: `${chunk === 1 ? 'b' : 'p'}${i}`, width: chunk })),
    },
    fn: ([v]) => Array.from({ length: parts }, (_, i) => (v >> (i * chunk)) & m),
  };
}

function merger(width: number, chunk: number): Primitive {
  const parts = width / chunk;
  const m = maskOf(chunk);
  return {
    def: {
      id: mergeId(width, chunk),
      name: chunk === 1 ? `Bündler ${width}` : `Bündler ${parts}×${chunk}→${width}`,
      symbol: 'Bund',
      primitive: true,
      description: `Fügt ${parts} Teile zu je ${chunk} Bit zu einem ${width}-Bit-Bus zusammen (erstes Teil = niederwertigste Bits).`,
      inputs: Array.from({ length: parts }, (_, i) => ({ name: `${chunk === 1 ? 'b' : 'p'}${i}`, width: chunk })),
      outputs: [{ name: 'out', width }],
    },
    fn: (ins) => [ins.reduce((acc, v, i) => acc | ((v & m) << (i * chunk)), 0)],
  };
}

const SPLITS: [number, number][] = [[2, 1], [4, 1], [8, 1], [16, 1], [8, 4], [16, 4], [16, 8]];

export const PRIMITIVES: Record<string, Primitive> = {
  NAND,
  DFF,
  ...Object.fromEntries(
    SPLITS.flatMap(([w, c]) => {
      const s = splitter(w, c);
      const m = merger(w, c);
      return [[s.def.id, s], [m.def.id, m]];
    }),
  ),
};

export const PRIMITIVE_DEFS: Record<string, ComponentDef> = Object.fromEntries(
  Object.values(PRIMITIVES).map((p) => [p.def.id, p.def]),
);
