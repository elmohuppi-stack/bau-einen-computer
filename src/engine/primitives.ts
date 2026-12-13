import { maskOf, type Circuit, type ComponentDef } from './types';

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

/**
 * Das NAND besteht intern aus zwei Öffner-Relais, die parallel geschaltet sind:
 * Strom kommt an, sobald mindestens ein Eingang aus ist. Diese Schaltung wird nur angezeigt,
 * wenn man in den Baustein hineinschaut; simuliert wird das NAND direkt.
 */
const NAND_INSIDE: Circuit = {
  nodes: [
    { id: 'a', kind: 'INPUT', label: 'a', x: 20, y: 40 },
    { id: 'b', kind: 'INPUT', label: 'b', x: 20, y: 200 },
    { id: 'v', kind: 'COMP', type: 'VCC', x: 20, y: 120 },
    { id: 'r1', kind: 'COMP', type: 'RELAY_NC', x: 200, y: 50 },
    { id: 'r2', kind: 'COMP', type: 'RELAY_NC', x: 200, y: 190 },
    { id: 'j', kind: 'COMP', type: 'JOIN', x: 380, y: 120 },
    { id: 'out', kind: 'OUTPUT', label: 'out', x: 540, y: 130 },
  ],
  wires: [
    { id: 'w1', from: { node: 'v', pin: 0 }, to: { node: 'r1', pin: 0 } },
    { id: 'w2', from: { node: 'a', pin: 0 }, to: { node: 'r1', pin: 1 } },
    { id: 'w3', from: { node: 'v', pin: 0 }, to: { node: 'r2', pin: 0 } },
    { id: 'w4', from: { node: 'b', pin: 0 }, to: { node: 'r2', pin: 1 } },
    { id: 'w5', from: { node: 'r1', pin: 0 }, to: { node: 'j', pin: 0 } },
    { id: 'w6', from: { node: 'r2', pin: 0 }, to: { node: 'j', pin: 1 } },
    { id: 'w7', from: { node: 'j', pin: 0 }, to: { node: 'out', pin: 0 } },
  ],
};

const NAND: Primitive = {
  def: {
    id: 'NAND',
    name: 'NAND',
    symbol: '&',
    primitive: true,
    description: 'Das Grundgatter: Der Ausgang ist nur dann 0, wenn beide Eingänge 1 sind.',
    inputs: [one('a'), one('b')],
    outputs: [one('out')],
    circuit: NAND_INSIDE,
    inputNodes: ['a', 'b'],
    outputNodes: ['out'],
  },
  fn: (i) => [i[0] & i[1] ? 0 : 1],
};

/** Bausteine des Schaltermodells: Strom, Relais, Zusammenführung. */
const VCC: Primitive = {
  def: {
    id: 'VCC',
    name: 'Spannungsquelle',
    symbol: '+',
    primitive: true,
    description: 'Liefert dauerhaft Strom (1).',
    inputs: [],
    outputs: [one('+')],
  },
  fn: () => [1],
};

const RELAY: Primitive = {
  def: {
    id: 'RELAY',
    name: 'Relais (Schließer)',
    symbol: 'Rel',
    primitive: true,
    labelPins: true,
    description:
      'Ein Schalter, den ein Signal steuert: Strom kommt von „strom“ nach „out“ nur durch, wenn die Spule Strom bekommt.',
    inputs: [one('strom'), one('spule')],
    outputs: [one('out')],
  },
  fn: ([i, c]) => [i & c],
};

const RELAY_NC: Primitive = {
  def: {
    id: 'RELAY_NC',
    name: 'Relais (Öffner)',
    symbol: 'Öffner',
    primitive: true,
    labelPins: true,
    description:
      'Das Gegenteil eines Schließers: Strom kommt von „strom“ nach „out“ nur durch, wenn die Spule KEINEN Strom bekommt.',
    inputs: [one('strom'), one('spule')],
    outputs: [one('out')],
  },
  fn: ([i, c]) => [i & (c ? 0 : 1)],
};

const JOIN: Primitive = {
  def: {
    id: 'JOIN',
    name: 'Zusammenführung',
    symbol: 'Zus.',
    primitive: true,
    labelPins: true,
    description:
      'Zwei Leitungen laufen zusammen: Strom kommt an, wenn er auf mindestens einer der beiden Leitungen ankommt.',
    inputs: [one('a'), one('b')],
    outputs: [one('out')],
  },
  fn: ([a, b]) => [a | b],
};

/** Geheimer Baustein für eine Rätselaufgabe (a ? b : c). */
const MYSTERY: Primitive = {
  def: {
    id: 'MYSTERY',
    name: 'Geheimer Baustein',
    symbol: '?',
    primitive: true,
    hidden: true,
    labelPins: true,
    description: 'Ein geheimer Baustein. Finde durch Ausprobieren heraus, was er tut.',
    inputs: [one('a'), one('b'), one('c')],
    outputs: [one('out')],
  },
  fn: ([a, b, c]) => [a ? b : c],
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

const SPLITS: [number, number][] = [
  [2, 1],
  [4, 1],
  [8, 1],
  [16, 1],
  [8, 4],
  [16, 4],
  [16, 8],
];

export const PRIMITIVES: Record<string, Primitive> = {
  VCC,
  RELAY,
  RELAY_NC,
  JOIN,
  NAND,
  DFF,
  MYSTERY,
  ...Object.fromEntries(
    SPLITS.flatMap(([w, c]) => {
      const s = splitter(w, c);
      const m = merger(w, c);
      return [
        [s.def.id, s],
        [m.def.id, m],
      ];
    }),
  ),
};

export const PRIMITIVE_DEFS: Record<string, ComponentDef> = Object.fromEntries(
  Object.values(PRIMITIVES).map((p) => [p.def.id, p.def]),
);
