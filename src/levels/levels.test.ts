import { describe, expect, it } from 'vitest';
import { compile, countGates, pinKey } from '../engine/compile';
import { PRIMITIVE_DEFS } from '../engine/primitives';
import { fullLib, libraryUpTo, run } from '../engine/testHelpers';
import type { Circuit, ComponentDef, Library } from '../engine/types';
import { runSpec } from '../engine/validate';
import { runLevel } from './check';
import { diagnose } from './diagnose';
import { LEVELS } from './levels';
import { withLoans } from './loan';
import { defFromLevel } from './progress';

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

  it('jede Reparaturaufgabe ist kaputt, lösbar und in jedem Kapitel vorhanden', () => {
    const repairs = LEVELS.filter((l) => l.tag === 'Reparatur');
    expect(new Set(repairs.map((l) => l.chapter))).toEqual(
      new Set(['signals', 'gates', 'binary', 'arith', 'alu', 'seq']),
    );
    const lib = withLoans();
    for (const l of repairs) {
      const broken = runLevel(l.start!, lib, l);
      expect(broken.passed, l.id).toBe(false);
      // Kaputt heißt: falsches Verhalten, nicht eine Fehlermeldung des Compilers.
      expect(broken.problems, l.id).toEqual([]);
      expect(runLevel(l.solution, lib, l).passed, l.id).toBe(true);
      for (const n of l.start!.nodes) if (n.kind === 'COMP') expect(l.palette, l.id).toContain(n.type);
    }
  });

  it('eine selbst gemachte Reparatur gilt nie als geladene Musterlösung', () => {
    for (const l of LEVELS.filter((x) => x.tag === 'Reparatur' && x.id !== 'repair-add4')) {
      const ids = new Set(l.solution.wires.map((w) => w.id));
      expect(
        l.start!.wires.filter((w) => ids.has(w.id)),
        l.id,
      ).toEqual([]);
    }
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

  it('verbietet den geheimen Baustein in der Rätselaufgabe', () => {
    const lv = LEVELS.find((l) => l.id === 'mystery')!;
    const c: Circuit = {
      nodes: lv.solution.nodes.filter((n) => n.kind !== 'COMP'),
      wires: [],
    };
    c.nodes.push({ id: 'm', kind: 'COMP', type: 'MYSTERY', x: 0, y: 0 });
    ['a', 'b', 'c'].forEach((p, i) =>
      c.wires.push({ id: `w${i}`, from: { node: `in_${p}`, pin: 0 }, to: { node: 'm', pin: i } }),
    );
    c.wires.push({ id: 'wo', from: { node: 'm', pin: 0 }, to: { node: 'out_out', pin: 0 } });
    const report = runLevel(c, PRIMITIVE_DEFS, lv);
    expect(report.passed).toBe(false);
    expect(report.problems.join(' ')).toContain('Nicht erlaubt');
  });

  it('erkennt verbotene Bausteine auch in selbst gebauten Bausteinen', () => {
    const lv = LEVELS.find((l) => l.id === 'mystery')!;
    const inner: Circuit = { nodes: lv.solution.nodes.filter((n) => n.kind !== 'COMP'), wires: [] };
    inner.nodes.push({ id: 'm', kind: 'COMP', type: 'MYSTERY', x: 0, y: 0 });
    ['a', 'b', 'c'].forEach((p, i) =>
      inner.wires.push({ id: `i${i}`, from: { node: `in_${p}`, pin: 0 }, to: { node: 'm', pin: i } }),
    );
    inner.wires.push({ id: 'io', from: { node: 'm', pin: 0 }, to: { node: 'out_out', pin: 0 } });
    const wrapper: ComponentDef = {
      id: 'WRAP',
      name: 'Wrapper',
      inputs: lv.inputs,
      outputs: lv.outputs,
      inputNodes: lv.inputs.map((p) => `in_${p.name}`),
      outputNodes: lv.outputs.map((p) => `out_${p.name}`),
      circuit: inner,
    };
    const top: Circuit = { nodes: lv.solution.nodes.filter((n) => n.kind !== 'COMP'), wires: [] };
    top.nodes.push({ id: 'w', kind: 'COMP', type: 'WRAP', x: 0, y: 0 });
    ['a', 'b', 'c'].forEach((p, i) =>
      top.wires.push({ id: `t${i}`, from: { node: `in_${p}`, pin: 0 }, to: { node: 'w', pin: i } }),
    );
    top.wires.push({ id: 'to', from: { node: 'w', pin: 0 }, to: { node: 'out_out', pin: 0 } });
    const report = runLevel(top, { ...PRIMITIVE_DEFS, WRAP: wrapper }, lv);
    expect(report.passed).toBe(false);
    expect(report.problems.join(' ')).toContain('Nicht erlaubt');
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
    for (const [a, b] of [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ]) {
      const plain = run(c, PRIMITIVE_DEFS, { a, b });
      const drilled = run(c, PRIMITIVE_DEFS, { a, b }, { drill: ['g'] });
      expect(drilled.comp.gates.some((g) => g.type === 'RELAY_NC')).toBe(true);
      const key = pinKey('', 'o', 'i', 0);
      expect(drilled.sim.valueOf(key)).toBe(plain.sim.valueOf(key));
      expect(plain.sim.valueOf(key)).toBe(a & b ? 0 : 1);
    }
  });

  it('jede Aufgabe ist ohne vorherige Aufgaben lösbar: fehlende Bausteine sind geliehen', () => {
    const lib = withLoans();
    for (const level of LEVELS) {
      for (const id of level.palette) if (id !== 'CONST') expect(lib[id], `${level.id}: ${id}`).toBeDefined();
      const report = runLevel(level.solution, lib, level);
      expect(report.problems, level.id).toEqual([]);
      expect(report.passed, level.id).toBe(true);
    }
  });

  it('eigene Bausteine ersetzen die Leihgabe, Grundbausteine lassen sich nicht überschreiben', () => {
    const xor = LEVELS.find((l) => l.id === 'xor')!;
    // Ein eigenes XOR aus 4 statt 6 NAND, damit es sich von der Leihgabe unterscheidet.
    const own = defFromLevel(xor, LEVELS.find((l) => l.id === 'xor4')!.solution);
    const lib = withLoans({ XOR: own, NAND: own });
    expect(lib.XOR).toBe(own);
    expect(lib.NAND).toBe(PRIMITIVE_DEFS.NAND);
    expect(lib.AND.loaned).toBe(true);
    // Ein geliehener Halbaddierer rechnet mit dem eigenen XOR: 4 (XOR) + 2 (AND) NAND.
    expect(countGates('HA', lib)).toBe(6);
  });

  it('die Gatterzahl folgt sofort einem sparsameren eigenen Baustein', () => {
    const xor = LEVELS.find((l) => l.id === 'xor')!;
    const ha = defFromLevel(
      LEVELS.find((l) => l.id === 'halfadder')!,
      LEVELS.find((l) => l.id === 'halfadder')!.solution,
    );
    const before = withLoans({ HA: ha });
    expect(countGates('HA', before)).toBe(8);
    const after = withLoans({ HA: ha, XOR: defFromLevel(xor, LEVELS.find((l) => l.id === 'xor4')!.solution) });
    expect(countGates('HA', after)).toBe(6);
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

  it('eine fehlerhafte Aufgaben-Spezifikation wird als Problem gemeldet statt zu werfen', () => {
    const lv = LEVELS.find((l) => l.id === 'light')!;
    const broken = { ...lv, spec: { type: 'expr', outputs: {} } } as typeof lv;
    const report = runLevel(lv.solution, { ...PRIMITIVE_DEFS }, broken);
    expect(report.passed).toBe(false);
    expect(report.problems.join(' ')).toContain('fehlerhaft');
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
