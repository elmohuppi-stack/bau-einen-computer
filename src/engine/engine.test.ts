import { describe, expect, it } from 'vitest';
import { runLevel } from '../levels/check';
import { diagnose } from '../levels/diagnose';
import { LEVELS, isLevelUnlocked } from '../levels/levels';
import { defFromLevel } from '../levels/progress';
import { compile, countGates, pinKey } from './compile';
import { compileExpr } from './expr';
import { PRIMITIVE_DEFS } from './primitives';
import { Simulation } from './simulate';
import { bits, bus, maskOf, type Circuit, type Library } from './types';
import { inputVectors, runSpec } from './validate';

function libraryUpTo(levelId?: string): Library {
  const lib: Library = { ...PRIMITIVE_DEFS };
  for (const l of LEVELS) {
    if (l.id === levelId) break;
    if (l.produces) lib[l.produces.id] = defFromLevel(l, l.solution);
  }
  return lib;
}
const fullLib = () => libraryUpTo();

const run = (c: Circuit, lib: Library, inputs: Record<string, number>, opts = {}) => {
  const comp = compile(c, lib, opts);
  const sim = new Simulation(comp);
  sim.settle(new Map(Object.entries(inputs)));
  return { comp, sim };
};

describe('Lernpfad', () => {
  it('jede Musterlösung besteht ihre Tests, aufbauend auf den vorherigen Bausteinen', () => {
    const lib: Library = { ...PRIMITIVE_DEFS };
    for (const level of LEVELS) {
      for (const n of level.solution.nodes) {
        if (n.kind === 'COMP') {
          expect(level.palette, `${level.id} nutzt ${n.type}`).toContain(n.type);
          expect(lib[n.type!], `${n.type} existiert vor ${level.id}`).toBeDefined();
        }
      }
      const c = compile(level.solution, lib);
      expect(c.errors, level.id).toEqual([]);
      const report = runLevel(level.solution, lib, level, c);
      expect(report.problems, level.id).toEqual([]);
      expect(report.passed, level.id).toBe(true);
      if (level.produces) lib[level.produces.id] = defFromLevel(level, level.solution);
    }
  });

  it('Reparaturaufgabe: die kaputte Startschaltung fällt durch, die Lösung besteht', () => {
    const lib = libraryUpTo('repair-add4');
    const lv = LEVELS.find((l) => l.id === 'repair-add4')!;
    const bad = runLevel(lv.start!, lib, lv);
    expect(bad.passed).toBe(false);
    expect(runLevel(lv.solution, lib, lv).passed).toBe(true);
  });

  it('Optimierungsaufgabe: das 6-NAND-XOR ist zu groß, 4 NAND genügen', () => {
    const lv = LEVELS.find((l) => l.id === 'xor4')!;
    const lib = libraryUpTo('xor4');
    const big = LEVELS.find((l) => l.id === 'xor')!.solution;
    const r = runLevel(big, lib, lv);
    expect(r.nandCount).toBe(6);
    expect(r.passed).toBe(false);
    expect(r.problems.join(' ')).toContain('höchstens 4');
    const ok = runLevel(lv.solution, lib, lv);
    expect(ok.nandCount).toBe(4);
    expect(ok.passed).toBe(true);
  });

  it('Diagnose benennt das verwechselte Gatter und konstante Ausgänge', () => {
    const lv = LEVELS.find((l) => l.id === 'xor')!;
    const lib = libraryUpTo('xor');
    // OR statt XOR bauen
    const or = LEVELS.find((l) => l.id === 'or')!;
    const orRep = runLevel(or.solution, libraryUpTo('or'), { ...lv, palette: [] } as typeof lv);
    expect(orRep.passed).toBe(false);
    expect(diagnose(orRep, lv).join(' ')).toContain('verhält sich wie OR');
    const empty = runLevel({ nodes: lv.solution.nodes.filter((n) => n.kind !== 'COMP'), wires: [] }, lib, lv);
    expect(diagnose(empty, lv).join(' ')).toContain('zeigt immer 0');
  });

  it('Rätselbaustein MYSTERY verhält sich wie der Multiplexer der Aufgabe', () => {
    const lv = LEVELS.find((l) => l.id === 'mystery')!;
    const c: Circuit = {
      nodes: lv.solution.nodes.filter((n) => n.kind !== 'COMP'),
      wires: [],
    };
    c.nodes.push({ id: 'm', kind: 'COMP', type: 'MYSTERY', x: 0, y: 0 });
    ['a', 'b', 'c'].forEach((p, i) => c.wires.push({ id: `w${i}`, from: { node: `in_${p}`, pin: 0 }, to: { node: 'm', pin: i } }));
    c.wires.push({ id: 'wo', from: { node: 'm', pin: 0 }, to: { node: 'out_out', pin: 0 } });
    expect(runLevel(c, PRIMITIVE_DEFS, lv).passed).toBe(true);
  });

  it('das NAND aus Relais verhält sich beim Hineinschauen genauso wie als Grundbaustein', () => {
    const c: Circuit = {
      nodes: [
        { id: 'a', kind: 'INPUT', label: 'a', x: 0, y: 0 },
        { id: 'b', kind: 'INPUT', label: 'b', x: 0, y: 0 },
        { id: 'g', kind: 'COMP', type: 'NAND', x: 0, y: 0 },
        { id: 'o', kind: 'OUTPUT', label: 'o', x: 0, y: 0 },
      ],
      wires: [
        { id: '1', from: { node: 'a', pin: 0 }, to: { node: 'g', pin: 0 } },
        { id: '2', from: { node: 'b', pin: 0 }, to: { node: 'g', pin: 1 } },
        { id: '3', from: { node: 'g', pin: 0 }, to: { node: 'o', pin: 0 } },
      ],
    };
    for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      const plain = run(c, PRIMITIVE_DEFS, { a, b });
      const drilled = run(c, PRIMITIVE_DEFS, { a, b }, { drill: ['g'] });
      expect(drilled.comp.gates.some((g) => g.type === 'RELAY_NC')).toBe(true);
      const key = pinKey('', 'o', 'i', 0);
      expect(drilled.sim.valueOf(key)).toBe(plain.sim.valueOf(key));
      expect(plain.sim.valueOf(key)).toBe(a & b ? 0 : 1);
    }
  });

  it('Zusatzaufgaben blockieren die Freischaltung nicht', () => {
    const idx = LEVELS.findIndex((l) => l.id === 'add16');
    const required = LEVELS.slice(0, idx).filter((l) => !l.optional).map((l) => l.id);
    expect(isLevelUnlocked(idx, required)).toBe(true);
    expect(isLevelUnlocked(idx, required.slice(0, -1))).toBe(false);
  });

  it('eine falsche Schaltung fällt durch', () => {
    const lib = libraryUpTo('xor');
    const xor = LEVELS.find((l) => l.id === 'xor')!;
    const wrong: Circuit = { ...xor.solution, wires: xor.solution.wires.slice(0, -1) };
    const report = runSpec(compile(wrong, lib), xor.inputs, xor.outputs, xor.spec);
    expect(report.passed).toBe(false);
  });

  it('eine Schaltung mit falscher Busbreite wird abgelehnt', () => {
    const lib = libraryUpTo('add4');
    const add4 = LEVELS.find((l) => l.id === 'add4')!;
    const sol = JSON.parse(JSON.stringify(add4.solution)) as Circuit;
    sol.nodes.find((n) => n.id === 'in_a')!.width = 8;
    const report = runSpec(compile(sol, lib), add4.inputs, add4.outputs, add4.spec);
    expect(report.passed).toBe(false);
    expect(report.problems.join(' ')).toContain('4 Bit');
  });

  it('alles besteht letztlich aus NAND-Gattern', () => {
    const lib = fullLib();
    expect(countGates('NOT', lib)).toBe(1);
    expect(countGates('AND', lib)).toBe(2);
    expect(countGates('OR', lib)).toBe(3);
    expect(countGates('XOR', lib)).toBe(6);
    expect(countGates('HA', lib)).toBe(8);
    expect(countGates('FA', lib)).toBe(19);
    expect(countGates('ADD4', lib)).toBe(76);
    expect(countGates('ADD16', lib)).toBe(304);
  });
});

describe('Abkürzung kleiner Bausteine', () => {
  it('liefert dasselbe wie die vollständige Zerlegung (16-Bit-Addierer)', () => {
    const lib = fullLib();
    const c: Circuit = {
      nodes: [
        { id: 'a', kind: 'INPUT', label: 'a', width: 16, x: 0, y: 0 },
        { id: 'b', kind: 'INPUT', label: 'b', width: 16, x: 0, y: 50 },
        { id: 'ci', kind: 'INPUT', label: 'ci', x: 0, y: 100 },
        { id: 'add', kind: 'COMP', type: 'ADD16', x: 100, y: 0 },
        { id: 's', kind: 'OUTPUT', label: 's', width: 16, x: 300, y: 0 },
        { id: 'co', kind: 'OUTPUT', label: 'co', x: 300, y: 50 },
      ],
      wires: [
        { id: '1', from: { node: 'a', pin: 0 }, to: { node: 'add', pin: 0 } },
        { id: '2', from: { node: 'b', pin: 0 }, to: { node: 'add', pin: 1 } },
        { id: '3', from: { node: 'ci', pin: 0 }, to: { node: 'add', pin: 2 } },
        { id: '4', from: { node: 'add', pin: 0 }, to: { node: 's', pin: 0 } },
        { id: '5', from: { node: 'add', pin: 1 }, to: { node: 'co', pin: 0 } },
      ],
    };
    const fast = compile(c, lib);
    const full = compile(c, lib, { shortcut: false });
    expect(fast.gates.length).toBeLessThan(20);
    expect(full.gates.length).toBeGreaterThan(300);
    const simFast = new Simulation(fast);
    const simFull = new Simulation(full);
    const out = (comp: typeof fast, sim: Simulation) => [sim.values[comp.outputs[0].net], sim.values[comp.outputs[1].net]];
    let seed = 7;
    for (let i = 0; i < 200; i++) {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      const a = (seed >> 4) & 0xffff;
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      const b = (seed >> 4) & 0xffff;
      const ci = seed & 1;
      const inputs = new Map([['a', a], ['b', b], ['ci', ci]]);
      simFast.settle(inputs);
      simFull.settle(inputs);
      expect(out(fast, simFast)).toEqual([(a + b + ci) & 0xffff, (a + b + ci) >> 16]);
      expect(out(full, simFull)).toEqual(out(fast, simFast));
    }
  });

  it('der Baustein, in den man hineinschaut, wird vollständig zerlegt und zeigt echte Signale', () => {
    const lib = fullLib();
    const c: Circuit = {
      nodes: [
        { id: 'a', kind: 'INPUT', label: 'a', x: 0, y: 0 },
        { id: 'b', kind: 'INPUT', label: 'b', x: 0, y: 50 },
        { id: 'h', kind: 'COMP', type: 'HA', x: 100, y: 0 },
        { id: 's', kind: 'OUTPUT', label: 's', x: 200, y: 0 },
      ],
      wires: [
        { id: 'w1', from: { node: 'a', pin: 0 }, to: { node: 'h', pin: 0 } },
        { id: 'w2', from: { node: 'b', pin: 0 }, to: { node: 'h', pin: 1 } },
        { id: 'w3', from: { node: 'h', pin: 0 }, to: { node: 's', pin: 0 } },
      ],
    };
    const shortcut = run(c, lib, { a: 1, b: 1 });
    expect(shortcut.comp.gates.length).toBe(1); // Halbaddierer ist eine Tabelle
    const innerAnd = lib.HA.circuit!.nodes.find((n) => n.type === 'AND')!;
    expect(shortcut.sim.valueOf(pinKey('h/', innerAnd.id, 'o', 0))).toBeUndefined();

    const drilled = run(c, lib, { a: 1, b: 1 }, { drill: ['h'] });
    expect(drilled.sim.valueOf(pinKey('', 's', 'i', 0))).toBe(0);
    expect(drilled.sim.valueOf(pinKey('h/', innerAnd.id, 'o', 0))).toBe(1); // carry
    // darunter bleibt alles Weitere abgekürzt
    expect(drilled.comp.gates.length).toBe(2);
  });
});

describe('Simulation', () => {
  it('erkennt Schaltungen, die nicht zur Ruhe kommen', () => {
    const c: Circuit = {
      nodes: [{ id: 'n', kind: 'COMP', type: 'NAND', x: 0, y: 0 }],
      wires: [
        { id: 'w1', from: { node: 'n', pin: 0 }, to: { node: 'n', pin: 0 } },
        { id: 'w2', from: { node: 'n', pin: 0 }, to: { node: 'n', pin: 1 } },
      ],
    };
    const { sim } = run(c, PRIMITIVE_DEFS, {});
    expect(sim.stable).toBe(false);
  });

  const srLatch: Circuit = {
    nodes: [
      { id: 's', kind: 'INPUT', label: 's', x: 0, y: 0 },
      { id: 'r', kind: 'INPUT', label: 'r', x: 0, y: 50 },
      { id: 'n1', kind: 'COMP', type: 'NAND', x: 100, y: 0 },
      { id: 'n2', kind: 'COMP', type: 'NAND', x: 100, y: 50 },
      { id: 'q', kind: 'OUTPUT', label: 'q', x: 200, y: 0 },
    ],
    wires: [
      { id: 'w1', from: { node: 's', pin: 0 }, to: { node: 'n1', pin: 0 } },
      { id: 'w2', from: { node: 'n2', pin: 0 }, to: { node: 'n1', pin: 1 } },
      { id: 'w3', from: { node: 'r', pin: 0 }, to: { node: 'n2', pin: 1 } },
      { id: 'w4', from: { node: 'n1', pin: 0 }, to: { node: 'n2', pin: 0 } },
      { id: 'w5', from: { node: 'n1', pin: 0 }, to: { node: 'q', pin: 0 } },
    ],
  };

  it('ein SR-Latch aus zwei NAND hält seinen Zustand (aktiv low)', () => {
    const comp = compile(srLatch, PRIMITIVE_DEFS);
    expect(comp.schedule.some((s) => s.cyclic)).toBe(true);
    const sim = new Simulation(comp);
    const q = comp.outputs[0].net;
    const set = (s: number, r: number) => sim.settle(new Map([['s', s], ['r', r]]));
    set(0, 1);
    expect(sim.values[q]).toBe(1);
    set(1, 1);
    expect(sim.values[q]).toBe(1);
    set(1, 0);
    expect(sim.values[q]).toBe(0);
    set(1, 1);
    expect(sim.values[q]).toBe(0);
    expect(sim.stable).toBe(true);
  });

  it('das Ergebnis hängt nicht von der Gatterreihenfolge ab', () => {
    const reversed: Circuit = { ...srLatch, nodes: [...srLatch.nodes].reverse(), wires: [...srLatch.wires].reverse() };
    const a = new Simulation(compile(srLatch, PRIMITIVE_DEFS));
    const b = new Simulation(compile(reversed, PRIMITIVE_DEFS));
    const seq: [number, number][] = [[0, 1], [1, 1], [1, 0], [1, 1], [0, 1], [1, 1]];
    for (const [s, r] of seq) {
      a.settle(new Map([['s', s], ['r', r]]));
      b.settle(new Map([['s', s], ['r', r]]));
      expect(b.values[b.c.outputs[0].net]).toBe(a.values[a.c.outputs[0].net]);
    }
  });

  it('S=R=0 gleichzeitig loslassen: der Latch schwingt (Metastabilität sichtbar)', () => {
    const comp = compile(srLatch, PRIMITIVE_DEFS);
    const sim = new Simulation(comp);
    sim.settle(new Map([['s', 0], ['r', 0]]));
    sim.settle(new Map([['s', 1], ['r', 1]]));
    expect(sim.stable).toBe(false);
  });

  it('ein Kurzschluss (zwei Treiber auf einer Leitung) wird gemeldet', () => {
    const c: Circuit = {
      nodes: [
        { id: 'n1', kind: 'COMP', type: 'NAND', x: 0, y: 0 },
        { id: 'n2', kind: 'COMP', type: 'NAND', x: 0, y: 50 },
        { id: 'n3', kind: 'COMP', type: 'NAND', x: 100, y: 0 },
      ],
      wires: [
        { id: 'a', from: { node: 'n1', pin: 0 }, to: { node: 'n3', pin: 0 } },
        { id: 'b', from: { node: 'n2', pin: 0 }, to: { node: 'n3', pin: 0 } },
      ],
    };
    expect(compile(c, PRIMITIVE_DEFS).errors.join(' ')).toContain('Kurzschluss');
  });

  it('Konstanten und Busse: Teiler und Bündler', () => {
    const c: Circuit = {
      nodes: [
        { id: 'k', kind: 'CONST', value: 0b0011, width: 4, x: 0, y: 0 },
        { id: 'sp', kind: 'COMP', type: 'SPLIT:4:1', x: 0, y: 0 },
        { id: 'mg', kind: 'COMP', type: 'MERGE:4:1', x: 0, y: 0 },
        { id: 'o', kind: 'OUTPUT', label: 'o', width: 4, x: 0, y: 0 },
        { id: 'b1', kind: 'OUTPUT', label: 'b1', x: 0, y: 0 },
      ],
      wires: [
        { id: '1', from: { node: 'k', pin: 0 }, to: { node: 'sp', pin: 0 } },
        { id: '2', from: { node: 'sp', pin: 0 }, to: { node: 'mg', pin: 3 } },
        { id: '3', from: { node: 'sp', pin: 3 }, to: { node: 'mg', pin: 0 } },
        { id: '4', from: { node: 'sp', pin: 1 }, to: { node: 'mg', pin: 1 } },
        { id: '5', from: { node: 'sp', pin: 2 }, to: { node: 'mg', pin: 2 } },
        { id: '6', from: { node: 'mg', pin: 0 }, to: { node: 'o', pin: 0 } },
        { id: '7', from: { node: 'sp', pin: 1 }, to: { node: 'b1', pin: 0 } },
      ],
    };
    const { comp, sim } = run(c, PRIMITIVE_DEFS, {});
    expect(comp.errors).toEqual([]);
    expect(sim.values[comp.outputs[0].net]).toBe(0b1010); // Bit 0 und Bit 3 vertauscht
    expect(sim.values[comp.outputs[1].net]).toBe(1);
  });
});

describe('D-Flip-Flop und Takt', () => {
  /** 1-Bit-Register: d, load, clk -> q. Besteht aus Multiplexer (NAND) und DFF. */
  const register: Circuit = {
    nodes: [
      { id: 'd', kind: 'INPUT', label: 'd', x: 0, y: 0 },
      { id: 'ld', kind: 'INPUT', label: 'load', x: 0, y: 50 },
      { id: 'clk', kind: 'INPUT', label: 'clk', x: 0, y: 100 },
      { id: 'nl', kind: 'COMP', type: 'NAND', x: 0, y: 0 }, // NOT load
      { id: 'a1', kind: 'COMP', type: 'NAND', x: 0, y: 0 }, // d & load
      { id: 'a2', kind: 'COMP', type: 'NAND', x: 0, y: 0 }, // q & !load
      { id: 'mx', kind: 'COMP', type: 'NAND', x: 0, y: 0 },
      { id: 'ff', kind: 'COMP', type: 'DFF', x: 0, y: 0 },
      { id: 'q', kind: 'OUTPUT', label: 'q', x: 0, y: 0 },
    ],
    wires: [
      { id: '1', from: { node: 'ld', pin: 0 }, to: { node: 'nl', pin: 0 } },
      { id: '2', from: { node: 'ld', pin: 0 }, to: { node: 'nl', pin: 1 } },
      { id: '3', from: { node: 'd', pin: 0 }, to: { node: 'a1', pin: 0 } },
      { id: '4', from: { node: 'ld', pin: 0 }, to: { node: 'a1', pin: 1 } },
      { id: '5', from: { node: 'ff', pin: 0 }, to: { node: 'a2', pin: 0 } },
      { id: '6', from: { node: 'nl', pin: 0 }, to: { node: 'a2', pin: 1 } },
      { id: '7', from: { node: 'a1', pin: 0 }, to: { node: 'mx', pin: 0 } },
      { id: '8', from: { node: 'a2', pin: 0 }, to: { node: 'mx', pin: 1 } },
      { id: '9', from: { node: 'mx', pin: 0 }, to: { node: 'ff', pin: 0 } },
      { id: '10', from: { node: 'clk', pin: 0 }, to: { node: 'ff', pin: 1 } },
      { id: '11', from: { node: 'ff', pin: 0 }, to: { node: 'q', pin: 0 } },
    ],
  };

  it('Testablauf: ein Register übernimmt nur bei load und steigender Flanke', () => {
    const comp = compile(register, PRIMITIVE_DEFS);
    expect(comp.errors).toEqual([]);
    expect(comp.dffs.length).toBe(1);
    const report = runSpec(comp, bits('d', 'load', 'clk'), bits('q'), {
      type: 'seq',
      steps: [
        { set: { d: 1 }, expect: { q: 0 }, note: 'ohne Takt ändert sich nichts' },
        { set: { load: 0 }, clock: true, expect: { q: 0 }, note: 'load=0: alter Wert bleibt' },
        { set: { load: 1 }, clock: true, expect: { q: 1 }, note: 'load=1: d wird übernommen' },
        { set: { d: 0, load: 0 }, expect: { q: 1 } },
        { clock: true, expect: { q: 1 } },
        { set: { load: 1 }, clock: true, expect: { q: 0 } },
      ],
    });
    expect(report.rows.map((r) => r.ok)).toEqual([true, true, true, true, true, true]);
    expect(report.passed).toBe(true);
  });

  it('eine falsche Verdrahtung fällt im Testablauf durch', () => {
    const broken: Circuit = { ...register, wires: register.wires.filter((w) => w.id !== '9') };
    const report = runSpec(compile(broken, PRIMITIVE_DEFS), bits('d', 'load', 'clk'), bits('q'), {
      type: 'seq',
      steps: [{ set: { d: 1, load: 1 }, clock: true, expect: { q: 1 } }],
    });
    expect(report.passed).toBe(false);
  });

  it('Schieberegister: alle Flip-Flops tasten gleichzeitig ab', () => {
    const c: Circuit = {
      nodes: [
        { id: 'in', kind: 'INPUT', label: 'in', x: 0, y: 0 },
        { id: 'clk', kind: 'INPUT', label: 'clk', x: 0, y: 0 },
        { id: 'f1', kind: 'COMP', type: 'DFF', x: 0, y: 0 },
        { id: 'f2', kind: 'COMP', type: 'DFF', x: 0, y: 0 },
        { id: 'f3', kind: 'COMP', type: 'DFF', x: 0, y: 0 },
        { id: 'out', kind: 'OUTPUT', label: 'out', x: 0, y: 0 },
      ],
      wires: [
        { id: '1', from: { node: 'in', pin: 0 }, to: { node: 'f1', pin: 0 } },
        { id: '2', from: { node: 'f1', pin: 0 }, to: { node: 'f2', pin: 0 } },
        { id: '3', from: { node: 'f2', pin: 0 }, to: { node: 'f3', pin: 0 } },
        { id: '4', from: { node: 'f3', pin: 0 }, to: { node: 'out', pin: 0 } },
        ...['f1', 'f2', 'f3'].map((f, i) => ({ id: `c${i}`, from: { node: 'clk', pin: 0 }, to: { node: f, pin: 1 } })),
      ],
    };
    const comp = compile(c, PRIMITIVE_DEFS);
    const sim = new Simulation(comp);
    const pulse = (inp: number) => {
      sim.settle(new Map([['in', inp], ['clk', 0]]));
      sim.settle(new Map([['in', inp], ['clk', 1]]));
    };
    const out = () => sim.values[comp.outputs[0].net];
    pulse(1);
    expect(out()).toBe(0);
    pulse(0);
    expect(out()).toBe(0);
    pulse(0);
    expect(out()).toBe(1); // erst nach drei Takten angekommen
    pulse(0);
    expect(out()).toBe(0);
  });

  it('Zähler: ein Flip-Flop mit Rückführung über NOT zählt 0,1,0,1', () => {
    const c: Circuit = {
      nodes: [
        { id: 'clk', kind: 'INPUT', label: 'clk', x: 0, y: 0 },
        { id: 'ff', kind: 'COMP', type: 'DFF', x: 0, y: 0 },
        { id: 'n', kind: 'COMP', type: 'NAND', x: 0, y: 0 },
        { id: 'q', kind: 'OUTPUT', label: 'q', x: 0, y: 0 },
      ],
      wires: [
        { id: '1', from: { node: 'ff', pin: 0 }, to: { node: 'n', pin: 0 } },
        { id: '2', from: { node: 'ff', pin: 0 }, to: { node: 'n', pin: 1 } },
        { id: '3', from: { node: 'n', pin: 0 }, to: { node: 'ff', pin: 0 } },
        { id: '4', from: { node: 'clk', pin: 0 }, to: { node: 'ff', pin: 1 } },
        { id: '5', from: { node: 'ff', pin: 0 }, to: { node: 'q', pin: 0 } },
      ],
    };
    const report = runSpec(compile(c, PRIMITIVE_DEFS), bits('clk'), bits('q'), {
      type: 'seq',
      steps: [1, 0, 1, 0, 1].map((q) => ({ clock: true, expect: { q } })),
    });
    expect(report.passed).toBe(true);
  });
});

describe('Ausdrücke und Testvektoren', () => {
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
    expect(inputVectors([bus('a', 16), bus('b', 16), ...bits('cin')]).vectors).toEqual(big.vectors); // deterministisch
  });
});
