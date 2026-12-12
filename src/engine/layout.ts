import type { CNode, Library } from './types';

export const PIN_GAP = 24;
export const IO_W = 84;
export const IO_H = 40;
export const COMP_W = 110;

export function pinCounts(node: CNode, lib: Library): { ins: number; outs: number } {
  if (node.kind === 'INPUT') return { ins: 0, outs: 1 };
  if (node.kind === 'OUTPUT') return { ins: 1, outs: 0 };
  const def = lib[node.type ?? ''];
  return { ins: def?.inputs.length ?? 0, outs: def?.outputs.length ?? 0 };
}

export function nodeSize(node: CNode, lib: Library): { w: number; h: number } {
  if (node.kind !== 'COMP') return { w: IO_W, h: IO_H };
  const { ins, outs } = pinCounts(node, lib);
  return { w: COMP_W, h: Math.max(ins, outs, 1) * PIN_GAP + 20 };
}

export function pinPos(node: CNode, lib: Library, dir: 'i' | 'o', i: number): { x: number; y: number } {
  const { w, h } = nodeSize(node, lib);
  const { ins, outs } = pinCounts(node, lib);
  const count = dir === 'i' ? ins : outs;
  return {
    x: node.x + (dir === 'i' ? 0 : w),
    y: node.y + h / 2 + (i - (count - 1) / 2) * PIN_GAP,
  };
}
