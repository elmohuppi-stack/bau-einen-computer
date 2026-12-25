import { t } from '../i18n';
import { countGates } from '../engine/compile';
import { cloneCircuit, type Circuit, type ComponentDef, type Library } from '../engine/types';
import { inId, outId } from './builder';
import type { SaveState } from '../storage/db';
import { LEVELS, type Level } from './levels';

/** Die Musterlösung wurde geladen. Eine schon eigenständig gelöste Aufgabe behält ihren Status. */
export function markSolutionLoaded(save: SaveState, levelId: string): SaveState {
  const add = (list: string[]) => (list.includes(levelId) ? list : [...list, levelId]);
  return {
    ...save,
    solutionLoaded: add(save.solutionLoaded),
    assisted: save.completed.includes(levelId) ? save.assisted : add(save.assisted),
  };
}

/** Neuanfang bei leerer Schaltung. „Mit Lösung“ bleibt, bis die Aufgabe eigenständig gelöst ist. */
export function markRestarted(save: SaveState, levelId: string): SaveState {
  if (!save.solutionLoaded.includes(levelId)) return save;
  return { ...save, solutionLoaded: save.solutionLoaded.filter((id) => id !== levelId) };
}

/** Gibt es zu diesem Baustein eine Optimierungsaufgabe, die ihn ersetzen darf? */
const isImprovable = (componentId: string) => LEVELS.some((l) => l.improves === componentId);

/** Legt den Baustein ab, den eine bestandene Aufgabe liefert oder verbessert. */
function storeComponent(own: Library, level: Level, circuit: Circuit, independent: boolean, lib: Library): Library {
  const source = level.produces
    ? level
    : independent
      ? LEVELS.find((l) => l.produces?.id === level.improves)
      : undefined;
  if (!source?.produces) return own;
  const id = source.produces.id;
  const def = defFromLevel(source, circuit);
  // Eine sparsamere eigene Fassung aus der Optimierungsaufgabe wird nicht durch eine größere ersetzt.
  if (own[id] && isImprovable(id) && countGates(id, { ...lib, [id]: def }) > countGates(id, lib)) return own;
  return { ...own, [id]: def };
}

/**
 * Trägt eine bestandene Aufgabe ein. `independent`: ohne geladene Musterlösung bestanden.
 * `lib` ist die vollständige Bibliothek (für den Vergleich der Gatterzahlen).
 */
export function applySolved(
  save: SaveState,
  level: Level,
  circuit: Circuit,
  independent: boolean,
  lib: Library,
): SaveState {
  const completed = save.completed.includes(level.id);
  const assisted = save.assisted.includes(level.id);
  // Wer schon selbst gelöst hat, verliert durch die Musterlösung weder den Status noch den eigenen Baustein.
  if (!independent && completed && !assisted) return save;
  const others = save.assisted.filter((id) => id !== level.id);
  return {
    ...save,
    library: storeComponent(save.library, level, circuit, independent, lib),
    completed: completed ? save.completed : [...save.completed, level.id],
    assisted: independent ? others : [...others, level.id],
  };
}

/** Macht aus der gelösten Aufgabe einen wiederverwendbaren Baustein. */
export function defFromLevel(level: Level, circuit: Circuit): ComponentDef {
  const p = level.produces!;
  // Ein Baustein darf andere Anschlussnamen und eine andere Reihenfolge haben als die Aufgabe (Rätsel).
  const pins = p.pins
    ? p.pins.map(({ name, from }) => ({ name, port: level.inputs.find((i) => i.name === from)! }))
    : level.inputs.map((port) => ({ name: port.name, port }));
  const inner = cloneCircuit(circuit);
  for (const { name, port } of pins) {
    const node = inner.nodes.find((n) => n.id === inId(port.name));
    if (node) node.label = name;
  }
  return {
    id: p.id,
    name: p.name,
    symbol: p.symbol,
    description: p.description,
    inputs: pins.map(({ name, port }) => ({ name, width: port.width })),
    outputs: level.outputs.map((p) => ({ ...p })),
    inputNodes: pins.map(({ port }) => inId(port.name)),
    outputNodes: level.outputs.map((p) => outId(p.name)),
    circuit: inner,
  };
}

/** Macht aus einer Schaltung der Freien Werkstatt einen Baustein. Die Reihenfolge der Anschlüsse ist die Reihenfolge, in der die Schalter und Lampen angelegt wurden. */
export function defFromCircuit(id: string, name: string, circuit: Circuit): ComponentDef {
  const ins = circuit.nodes.filter((n) => n.kind === 'INPUT');
  const outs = circuit.nodes.filter((n) => n.kind === 'OUTPUT');
  return {
    id,
    name,
    symbol: name.slice(0, 4),
    description: t('Eigener Baustein aus der Freien Werkstatt.', 'Your own part from the free workshop.'),
    inputs: ins.map((n) => ({ name: n.label ?? '?', width: n.width ?? 1 })),
    outputs: outs.map((n) => ({ name: n.label ?? '?', width: n.width ?? 1 })),
    inputNodes: ins.map((n) => n.id),
    outputNodes: outs.map((n) => n.id),
    circuit: cloneCircuit(circuit),
  };
}
