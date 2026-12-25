import { compile, failedCompiled, type Compiled } from '../engine/compile';
import type { Circuit, Library } from '../engine/types';
import { errorMessage, runSpec, type TestReport } from '../engine/validate';
import type { Level } from './levels';

export interface LevelReport extends TestReport {
  /** Anzahl der NAND-Gatter (nur bei Aufgaben mit Höchstzahl). */
  nandCount?: number;
}

/** Zählt die NAND-Gatter einer Schaltung, alle Bausteine vollständig zerlegt. */
export function nandCountOf(circuit: Circuit, lib: Library): number {
  return compile(circuit, lib, { shortcut: false }).gates.filter((g) => g.type === 'NAND').length;
}

/** Sammelt alle Bausteintypen, die in der Schaltung und ihren inneren Schaltungen vorkommen. */
function collectTypes(circuit: Circuit, lib: Library, out: Set<string>, visited: Set<string>): void {
  for (const node of circuit.nodes) {
    if (node.kind !== 'COMP' || !node.type) continue;
    out.add(node.type);
    const def = lib[node.type];
    if (!def?.circuit || visited.has(node.type)) continue;
    visited.add(node.type);
    collectTypes(def.circuit, lib, out, visited);
  }
}

/** Prüft eine Schaltung gegen eine Aufgabe: Spezifikation und gegebenenfalls Gatter-Höchstzahl. */
export function runLevel(circuit: Circuit, lib: Library, level: Level, compiled?: Compiled): LevelReport {
  let c: Compiled;
  try {
    c = compiled ?? compile(circuit, lib);
  } catch (e) {
    c = failedCompiled(`Die Schaltung konnte nicht übersetzt werden: ${errorMessage(e)}`);
  }

  let report: LevelReport;
  try {
    report = runSpec(c, level.inputs, level.outputs, level.spec);
  } catch (e) {
    report = {
      kind: level.spec.type === 'expr' ? 'comb' : 'seq',
      rows: [],
      passed: false,
      problems: [`Die Aufgabe ist fehlerhaft: ${errorMessage(e)}`],
      exhaustive: false,
    };
  }

  if (level.forbid?.length) {
    const used = new Set<string>();
    collectTypes(circuit, lib, used, new Set());
    const forbidden = level.forbid.filter((type) => used.has(type));
    if (forbidden.length) {
      report.passed = false;
      const names = forbidden.map((type) => (lib[type]?.name ? `„${lib[type].name}“` : `„${type}“`));
      report.problems = [...report.problems, `Nicht erlaubt: ${names.join(', ')}.`];
    }
  }

  for (const [type, max] of Object.entries(level.maxParts ?? {})) {
    const n = circuit.nodes.filter((node) => node.kind === 'COMP' && node.type === type).length;
    if (n > max) {
      report.passed = false;
      report.problems = [
        ...report.problems,
        `Du verwendest ${n} × „${lib[type]?.name ?? type}“, erlaubt sind höchstens ${max}.`,
      ];
    }
  }

  if (level.maxNand !== undefined) {
    try {
      const n = nandCountOf(circuit, lib);
      report.nandCount = n;
      if (n > level.maxNand) {
        report.passed = false;
        report.problems = [
          ...report.problems,
          `Du verwendest ${n} NAND-Gatter, erlaubt sind höchstens ${level.maxNand}.`,
        ];
      }
    } catch (e) {
      report.passed = false;
      report.problems = [...report.problems, `Die Gatterzahl konnte nicht berechnet werden: ${errorMessage(e)}`];
    }
  }
  return report;
}
