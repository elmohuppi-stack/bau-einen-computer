import type { CNode, Library } from './types';

export const PIN_GAP = 24;
export const IO_W = 84;
export const BUS_IO_W = 134;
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

/** Platz jedes Anschlusses einer Seite; eine unpassende Reihenfolge wird ignoriert. */
export function pinSlots(node: CNode, lib: Library, dir: 'i' | 'o'): number[] {
  const { ins, outs } = pinCounts(node, lib);
  const count = dir === 'i' ? ins : outs;
  const order = node.pinOrder?.[dir];
  const valid =
    order?.length === count &&
    new Set(order).size === count &&
    order.every((v) => Number.isInteger(v) && v >= 0 && v < count);
  return valid ? order : Array.from({ length: count }, (_, i) => i);
}

export function pinPos(node: CNode, lib: Library, dir: 'i' | 'o', i: number): { x: number; y: number } {
  const { w, h } = nodeSize(node, lib);
  const slots = pinSlots(node, lib, dir);
  return {
    x: node.x + (dir === 'i' ? 0 : w),
    y: node.y + h / 2 + ((slots[i] ?? i) - (slots.length - 1) / 2) * PIN_GAP,
  };
}

/** Schiebt einen Anschluss auf den Platz, der der Höhe y am nächsten liegt; der dortige tauscht mit ihm. */
export function movePin(node: CNode, lib: Library, dir: 'i' | 'o', i: number, y: number): CNode {
  const slots = [...pinSlots(node, lib, dir)];
  const { h } = nodeSize(node, lib);
  const raw = Math.round((y - node.y - h / 2) / PIN_GAP + (slots.length - 1) / 2);
  const target = Math.min(slots.length - 1, Math.max(0, raw));
  if (target === slots[i]) return node;
  slots[slots.indexOf(target)] = slots[i];
  slots[i] = target;
  return { ...node, pinOrder: { ...node.pinOrder, [dir]: slots } };
}

export interface PinHit {
  node: string;
  dir: 'i' | 'o';
  pin: number;
  x: number;
  y: number;
}

/** Innerhalb eines Knotens greift nur ein kleiner Umkreis, damit man ihn noch anfassen kann. */
const PIN_REACH_INSIDE = 14;

export function nodeAt(nodes: CNode[], lib: Library, x: number, y: number): CNode | undefined {
  return [...nodes].reverse().find((n) => {
    const { w, h } = nodeSize(n, lib);
    return x >= n.x && x <= n.x + w && y >= n.y && y <= n.y + h;
  });
}

/**
 * Nächster Anschluss im Umkreis `reach` (Weltkoordinaten). `accept` schränkt die Auswahl ein.
 */
export function nearestPin(
  nodes: CNode[],
  lib: Library,
  x: number,
  y: number,
  reach: number,
  accept: (hit: PinHit) => boolean = () => true,
): PinHit | undefined {
  let best: PinHit | undefined;
  let bestDist = reach;
  for (const n of nodes) {
    const { ins, outs } = pinCounts(n, lib);
    for (const dir of ['i', 'o'] as const) {
      for (let pin = 0; pin < (dir === 'i' ? ins : outs); pin++) {
        const p = pinPos(n, lib, dir, pin);
        const dist = Math.hypot(p.x - x, p.y - y);
        const hit = { node: n.id, dir, pin, ...p };
        if (dist <= bestDist && accept(hit)) {
          best = hit;
          bestDist = dist;
        }
      }
    }
  }
  return best;
}

/** Anschluss unter dem Zeiger beim Aufsetzen: außerhalb großzügig, auf einem Knoten knapp. */
export function pinUnderPointer(nodes: CNode[], lib: Library, x: number, y: number, reach: number) {
  return nearestPin(nodes, lib, x, y, nodeAt(nodes, lib, x, y) ? Math.min(reach, PIN_REACH_INSIDE) : reach);
}

/** Breite eines Anschlusses in Bit. */
export function pinWidth(node: CNode, lib: Library, dir: 'i' | 'o', i: number): number {
  if (node.kind !== 'COMP') return node.width ?? 1;
  const def = lib[node.type ?? ''];
  return (dir === 'i' ? def?.inputs[i] : def?.outputs[i])?.width ?? 1;
}
