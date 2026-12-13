import { LEVELS } from '../levels/levels';
import { defFromLevel } from '../levels/progress';
import { compile, type CompileOptions } from './compile';
import { PRIMITIVE_DEFS } from './primitives';
import { Simulation } from './simulate';
import type { Circuit, Library } from './types';

/** Bibliothek mit allen Bausteinen, die vor dem angegebenen Level entstehen. */
export function libraryUpTo(levelId?: string): Library {
  const lib: Library = { ...PRIMITIVE_DEFS };
  for (const l of LEVELS) {
    if (l.id === levelId) break;
    if (l.produces) lib[l.produces.id] = defFromLevel(l, l.solution);
  }
  return lib;
}

export const fullLib = () => libraryUpTo();

export const run = (c: Circuit, lib: Library, inputs: Record<string, number>, opts: CompileOptions = {}) => {
  const comp = compile(c, lib, opts);
  const sim = new Simulation(comp);
  sim.settle(new Map(Object.entries(inputs)));
  return { comp, sim };
};
