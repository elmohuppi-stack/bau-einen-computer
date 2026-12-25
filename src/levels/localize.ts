/** Übersetzt Aufgaben, Kapitel und Bausteine in die gewählte Sprache. Geprüft und gespeichert wird unverändert. */
import type { ComponentDef, Library } from '../engine/types';
import { getLang, t } from '../i18n';
import type { Chapter, Level } from './levels';
import { CHAPTERS_EN, LEVELS_EN, TAGS_EN } from './levels.en';

const levelCache = new WeakMap<Level, Level>();

export function localizeLevel(level: Level): Level {
  const en = LEVELS_EN[level.id];
  if (getLang() === 'de' || !en) return level;
  let out = levelCache.get(level);
  if (!out) {
    const spec = level.spec;
    out = {
      ...level,
      title: en.title,
      tag: level.tag && (TAGS_EN[level.tag] ?? level.tag),
      story: en.story,
      goal: en.goal,
      hint: en.hint,
      principle: en.principle,
      cause: en.cause,
      prediction: level.prediction && { ...level.prediction, ...en.prediction },
      unlocks: en.unlocks,
      produces: level.produces && { ...level.produces, ...componentText(level.produces.id) },
      spec: spec.type === 'seq' ? { ...spec, steps: spec.steps.map((s, i) => ({ ...s, note: en.notes?.[i] })) } : spec,
    };
    levelCache.set(level, out);
  }
  return out;
}

export function localizeChapter(chapter: Chapter): Chapter {
  return getLang() === 'de' ? chapter : { ...chapter, ...CHAPTERS_EN[chapter.id] };
}

interface Text {
  name: string;
  symbol?: string;
  description?: string;
}

const COMPONENTS_EN: Record<string, Text> = {
  NAND: { name: 'NAND', description: 'The basic gate: the output is 0 only when both inputs are 1.' },
  VCC: { name: 'Power source', description: 'Supplies current (1) all the time.' },
  RELAY: {
    name: 'Relay (normally open)',
    description: 'A switch controlled by a signal: current gets from “power” to “out” only when the coil is powered.',
  },
  RELAY_NC: {
    name: 'Relay (normally closed)',
    symbol: 'NC',
    description:
      'The opposite of a normally-open relay: current gets from “power” to “out” only when the coil is NOT powered.',
  },
  JOIN: {
    name: 'Junction',
    symbol: 'Join',
    description: 'Two wires run together: current arrives if it arrives on at least one of them.',
  },
  MYSTERY: { name: 'Secret part', description: 'A secret part. Find out by trying what it does.' },
  DFF: {
    name: 'D flip-flop',
    description: 'Stores 1 bit: on every rising clock edge (clk 0→1) q takes the value of d.',
  },
  NOT: { name: 'NOT', description: 'Inverts the signal.' },
  AND: { name: 'AND', description: 'Gives 1 when both inputs are 1.' },
  OR: { name: 'OR', description: 'Gives 1 when at least one input is 1.' },
  XOR: { name: 'XOR', description: 'Gives 1 when the inputs differ.' },
  MUX: { name: 'Multiplexer', description: 'Selects: sel = 0 → a, sel = 1 → b.' },
  HA: { name: 'Half adder', description: 'Adds two bits into sum and carry.' },
  FA: { name: 'Full adder', symbol: 'FA', description: 'Adds three bits into sum and carry.' },
  ADD4: { name: '4-bit adder', description: 'Adds two 4-bit numbers with carry.' },
  ADD16: { name: '16-bit adder', description: 'Adds two 16-bit numbers with carry.' },
  NEG4: { name: '4-bit negator', description: 'Forms the two’s complement of a 4-bit number.' },
  MUX4: { name: '4-bit multiplexer', description: 'Selects one of two 4-bit numbers: sel = 0 → a, sel = 1 → b.' },
  ZERO4: { name: 'Zero detector', description: 'Shows 1 when all 4 bits of the number are 0.' },
  SUB4: { name: '4-bit subtractor', description: 'Calculates a − b with 4 bits.' },
  ADDSUB4: { name: 'Adder/subtractor', description: 'Adds or subtracts, depending on the control signal sub.' },
  LOGIC4: {
    name: 'Bitwise logic',
    description: 'Combines two 4-bit numbers bitwise with AND (sel = 0) or OR (sel = 1).',
  },
  ALU4: { name: '4-bit ALU', description: 'Arithmetic unit: op selects +, −, AND, OR. zr reports a zero result.' },
  BIT: { name: '1-bit memory', description: 'Writes d on the clock pulse when we = 1.' },
  REG4: { name: '4-bit register', description: 'Remembers 4 bits; writes on the pulse when we = 1.' },
};

/** Englische Texte eines mitgelieferten Bausteins; für eigene Bausteine des Spielers gibt es keine. */
function componentText(id: string): Text | undefined {
  const [kind, width, chunk] = id.split(':');
  if (kind === 'SPLIT' || kind === 'MERGE') {
    const parts = Number(width) / Number(chunk);
    const bits = chunk === '1';
    return kind === 'SPLIT'
      ? {
          name: bits ? `Splitter ${width}` : `Splitter ${width}→${parts}×${chunk}`,
          symbol: 'Split',
          description: `Splits a ${width}-bit bus into ${parts} parts of ${chunk} bit (least significant part first).`,
        }
      : {
          name: bits ? `Merger ${width}` : `Merger ${parts}×${chunk}→${width}`,
          symbol: 'Merge',
          description: `Joins ${parts} parts of ${chunk} bit into a ${width}-bit bus (first part = lowest bits).`,
        };
  }
  return COMPONENTS_EN[id];
}

const libCache = new WeakMap<ComponentDef, ComponentDef>();

export function localizeLib(lib: Library): Library {
  if (getLang() === 'de') return lib;
  return Object.fromEntries(
    Object.entries(lib).map(([id, def]) => {
      const text = componentText(id);
      if (!text) return [id, def];
      let out = libCache.get(def);
      if (!out) libCache.set(def, (out = { ...def, ...text }));
      return [id, out];
    }),
  );
}

/** Name eines Bausteins, der nur als Kennung vorliegt. */
export const componentName = (id: string, german: string): string => t(german, componentText(id)?.name ?? german);
