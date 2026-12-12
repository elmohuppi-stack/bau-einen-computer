import { compile, type Compiled } from '../engine/compile';
import type { Circuit, Library } from '../engine/types';
import { runSpec, type TestReport } from '../engine/validate';
import type { Level } from './levels';

export interface LevelReport extends TestReport {
  /** Anzahl der NAND-Gatter (nur bei Aufgaben mit Höchstzahl). */
  nandCount?: number;
}

/** Zählt die NAND-Gatter einer Schaltung, alle Bausteine vollständig zerlegt. */
export function nandCountOf(circuit: Circuit, lib: Library): number {
  return compile(circuit, lib, { shortcut: false }).gates.filter((g) => g.type === 'NAND').length;
}

/** Prüft eine Schaltung gegen eine Aufgabe: Spezifikation und gegebenenfalls Gatter-Höchstzahl. */
export function runLevel(circuit: Circuit, lib: Library, level: Level, compiled?: Compiled): LevelReport {
  const c = compiled ?? compile(circuit, lib);
  const report: LevelReport = runSpec(c, level.inputs, level.outputs, level.spec);
  if (level.maxNand !== undefined) {
    const n = nandCountOf(circuit, lib);
    report.nandCount = n;
    if (n > level.maxNand) {
      report.passed = false;
      report.problems = [
        ...report.problems,
        `Du verwendest ${n} NAND-Gatter, erlaubt sind höchstens ${level.maxNand}.`,
      ];
    }
  }
  return report;
}
