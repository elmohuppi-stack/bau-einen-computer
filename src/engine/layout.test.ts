import { describe, expect, it } from 'vitest';
import { withLoans } from '../levels/loan';
import { movePin, nearestPin, pinPos, pinUnderPointer } from './layout';
import type { CNode } from './types';

const lib = withLoans();
const nand: CNode = { id: 'n', kind: 'COMP', type: 'NAND', x: 0, y: 0 };

describe('Anschlüsse treffen', () => {
  const a = pinPos(nand, lib, 'i', 0);

  it('fängt den nächsten Anschluss auch daneben', () => {
    expect(nearestPin([nand], lib, a.x - 20, a.y - 5, 30)).toMatchObject({ dir: 'i', pin: 0 });
    expect(nearestPin([nand], lib, a.x - 60, a.y, 30)).toBeUndefined();
  });

  it('lässt auf dem Bauteil Platz zum Anfassen', () => {
    expect(pinUnderPointer([nand], lib, a.x + 25, a.y, 36)).toBeUndefined();
    expect(pinUnderPointer([nand], lib, a.x - 25, a.y, 36)).toMatchObject({ pin: 0 });
  });
});

describe('Anschlüsse umsortieren', () => {
  it('tauscht die Plätze, ohne die Nummern der Anschlüsse zu ändern', () => {
    const [a, b] = [pinPos(nand, lib, 'i', 0), pinPos(nand, lib, 'i', 1)];
    const swapped = movePin(nand, lib, 'i', 0, b.y);
    expect(pinPos(swapped, lib, 'i', 0)).toEqual(b);
    expect(pinPos(swapped, lib, 'i', 1)).toEqual(a);
    expect(movePin(swapped, lib, 'i', 0, b.y)).toBe(swapped);
  });

  it('ignoriert eine unbrauchbare Reihenfolge', () => {
    const broken = { ...nand, pinOrder: { i: [1, 1] } };
    expect(pinPos(broken, lib, 'i', 1)).toEqual(pinPos(nand, lib, 'i', 1));
  });
});
