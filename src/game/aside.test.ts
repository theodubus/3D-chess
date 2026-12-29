import type { Piece } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { emptyAside, freePlace, placeOf } from './aside';

const pawn: Piece = { color: 'w', type: 'p' };
const queen: Piece = { color: 'w', type: 'q' };

describe('emptyAside', () => {
  it('n’a aucune pièce, et ne se partage pas d’une partie à l’autre', () => {
    const aside = emptyAside();
    aside.w.push(pawn);

    expect(emptyAside()).toEqual({ w: [], b: [] });
  });
});

describe('freePlace', () => {
  it('pose à la suite, ou à la place qu’une pièce a rendue', () => {
    expect(freePlace([])).toBe(0);
    expect(freePlace([pawn, queen])).toBe(2);
    expect(freePlace([pawn, undefined, queen, undefined])).toBe(1);
  });
});

describe('placeOf', () => {
  it('retrouve la première pièce de ce type, s’il y en a une', () => {
    expect(placeOf([undefined, pawn, queen, queen], 'q')).toBe(2);
    expect(placeOf([undefined, pawn], 'q')).toBeUndefined();
  });
});
