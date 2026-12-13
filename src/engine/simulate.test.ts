import { describe, expect, it } from 'vitest';
import { compile } from './compile';
import { PRIMITIVE_DEFS } from './primitives';
import { Simulation } from './simulate';
import { run } from './testHelpers';
import { bits, type Circuit } from './types';
import { runSpec } from './validate';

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
    const set = (s: number, r: number) =>
      sim.settle(
        new Map([
          ['s', s],
          ['r', r],
        ]),
      );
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
    const seq: [number, number][] = [
      [0, 1],
      [1, 1],
      [1, 0],
      [1, 1],
      [0, 1],
      [1, 1],
    ];
    for (const [s, r] of seq) {
      a.settle(
        new Map([
          ['s', s],
          ['r', r],
        ]),
      );
      b.settle(
        new Map([
          ['s', s],
          ['r', r],
        ]),
      );
      expect(b.values[b.c.outputs[0].net]).toBe(a.values[a.c.outputs[0].net]);
    }
  });

  it('S=R=0 gleichzeitig loslassen: der Latch schwingt (Metastabilität sichtbar)', () => {
    const comp = compile(srLatch, PRIMITIVE_DEFS);
    const sim = new Simulation(comp);
    sim.settle(
      new Map([
        ['s', 0],
        ['r', 0],
      ]),
    );
    sim.settle(
      new Map([
        ['s', 1],
        ['r', 1],
      ]),
    );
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
      sim.settle(
        new Map([
          ['in', inp],
          ['clk', 0],
        ]),
      );
      sim.settle(
        new Map([
          ['in', inp],
          ['clk', 1],
        ]),
      );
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
