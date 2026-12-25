import { t } from '../i18n';
import { compile, failedCompiled, type Compiled } from '../engine/compile';
import type { Circuit, Library } from '../engine/types';
import { errorMessage, runSpec, type TestReport } from '../engine/validate';
import type { Level } from './levels';

export interface LevelReport extends TestReport {
  /** Anzahl der NAND-Gatter (nur bei Aufgaben mit Höchstzahl). */
  nandCount?: number;
  /** Längster Weg in NAND-Stufen bis zu einem Ausgang (nur bei bestandenen Prüfungen gesetzt). */
  depth?: number;
}

/** Zählt die NAND-Gatter einer Schaltung, alle Bausteine vollständig zerlegt. */
export function nandCountOf(circuit: Circuit, lib: Library): number {
  return compile(circuit, lib, { shortcut: false }).gates.filter((g) => g.type === 'NAND').length;
}

/**
 * Längster Weg in NAND-Stufen von einem Eingang oder Speicher bis zu einem Ausgang. Jede Stufe kostet Zeit, die
 * Gatter laufen hintereinander. Parallele Gatter zählen nur einmal. Bausteine werden vollständig zerlegt.
 */
export function nandDepthOf(circuit: Circuit, lib: Library): number {
  const c = compile(circuit, lib, { shortcut: false });
  const depth = new Map<number, number>();
  for (const step of c.schedule) {
    for (const gi of step.gates) {
      const g = c.gates[gi];
      const d = 1 + Math.max(0, ...g.ins.map((n) => depth.get(n) ?? 0));
      for (const out of g.outs) depth.set(out, Math.max(depth.get(out) ?? 0, d));
    }
  }
  const outNets = c.outputs.flatMap((o) => [...Array(o.width).keys()].map((i) => o.net + i));
  return Math.max(0, ...outNets.map((n) => depth.get(n) ?? 0));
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
    c = failedCompiled(
      t('Die Schaltung konnte nicht übersetzt werden', 'The circuit could not be compiled') + `: ${errorMessage(e)}`,
    );
  }

  let report: LevelReport;
  try {
    report = runSpec(c, level.inputs, level.outputs, level.spec);
  } catch (e) {
    report = {
      kind: level.spec.type === 'expr' ? 'comb' : 'seq',
      rows: [],
      passed: false,
      problems: [t('Die Aufgabe ist fehlerhaft', 'The task is broken') + `: ${errorMessage(e)}`],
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
      report.problems = [...report.problems, t('Nicht erlaubt', 'Not allowed') + `: ${names.join(', ')}.`];
    }
  }

  for (const [type, max] of Object.entries(level.maxParts ?? {})) {
    const n = circuit.nodes.filter((node) => node.kind === 'COMP' && node.type === type).length;
    if (n > max) {
      report.passed = false;
      report.problems = [
        ...report.problems,
        t(
          `Du verwendest ${n} × „${lib[type]?.name ?? type}“, erlaubt sind höchstens ${max}.`,
          `You use ${n} × “${lib[type]?.name ?? type}”, at most ${max} are allowed.`,
        ),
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
          t(
            `Du verwendest ${n} NAND-Gatter, erlaubt sind höchstens ${level.maxNand}.`,
            `You use ${n} NAND gates, at most ${level.maxNand} are allowed.`,
          ),
        ];
      }
    } catch (e) {
      report.passed = false;
      report.problems = [
        ...report.problems,
        t('Die Gatterzahl konnte nicht berechnet werden', 'The gate count could not be computed') +
          `: ${errorMessage(e)}`,
      ];
    }
  }
  if (report.passed && (level.maxDepth !== undefined || level.showDepth)) {
    try {
      const d = nandDepthOf(circuit, lib);
      report.depth = d;
      if (level.maxDepth !== undefined && d > level.maxDepth) {
        report.passed = false;
        report.problems = [
          ...report.problems,
          t(
            `Die Schaltung braucht ${d} NAND-Stufen, erlaubt sind höchstens ${level.maxDepth}.`,
            `The circuit needs ${d} NAND stages, at most ${level.maxDepth} are allowed.`,
          ),
        ];
      }
    } catch (e) {
      report.passed = false;
      report.problems = [
        ...report.problems,
        t('Die Tiefe konnte nicht berechnet werden', 'The depth could not be computed') + `: ${errorMessage(e)}`,
      ];
    }
  }
  return report;
}
