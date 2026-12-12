import type { CNode, Library } from './types';

export const PIN_GAP = 24;
export const IO_W = 84;
export const BUS_IO_W = 124;
export const IO_H = 40;
export const COMP_W = 110;
export const CONST_W = 64;
export const CONST_H = 34;

export function pinCounts(node: CNode, lib: Library): { ins: number; outs: number } {
  if (node.kind === 'INPUT' || node.kind === 'CONST') return { ins: 0, outs: 1 };
  if (node.kind === 'OUTPUT') return { ins: 1, outs: 0 };
  const def = lib[node.type ?? ''];
  return { ins: def?.inputs.length ?? 0, outs: def?.outputs.length ?? 0 };
}

export function nodeSize(node: CNode, lib: Library): { w: number; h: number } {
  if (node.kind === 'CONST') return { w: CONST_W, h: CONST_H };
  if (node.kind !== 'COMP') return { w: (node.width ?? 1) > 1 ? BUS_IO_W : IO_W, h: IO_H };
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

/** Breite eines Anschlusses in Bit. */
export function pinWidth(node: CNode, lib: Library, dir: 'i' | 'o', i: number): number {
  if (node.kind !== 'COMP') return node.width ?? 1;
  const def = lib[node.type ?? ''];
  return (dir === 'i' ? def?.inputs[i] : def?.outputs[i])?.width ?? 1;
}
