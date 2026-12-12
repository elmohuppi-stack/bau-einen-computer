import type { ComponentDef } from './types';

/**
 * Elementare Bausteine. Bewusst nur NAND: Alles andere baut der Spieler selbst.
 * (NAND entspricht zwei in Reihe geschalteten Schaltern, deren Strom eine Lampe kurzschließt.)
 */
export interface Primitive {
  def: ComponentDef;
  fn: (ins: number[]) => number[];
}

export const PRIMITIVES: Record<string, Primitive> = {
  NAND: {
    def: {
      id: 'NAND',
      name: 'NAND',
      symbol: '&',
      primitive: true,
      description: 'Das Grundgatter: Der Ausgang ist nur dann 0, wenn beide Eingänge 1 sind.',
      inputs: ['a', 'b'],
      outputs: ['out'],
    },
    fn: (i) => [i[0] & i[1] ? 0 : 1],
  },
};

export const PRIMITIVE_DEFS: Record<string, ComponentDef> = Object.fromEntries(
  Object.values(PRIMITIVES).map((p) => [p.def.id, p.def]),
);
