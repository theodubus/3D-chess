import type { Piece } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { emptyAside, freePlace, takeBack } from './aside';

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

describe('takeBack', () => {
  const isQueen = ({ type }: Piece) => type === 'q';

  it('rend la première pièce qui convient, et laisse sa place vide', () => {
    const second = { ...queen };
    const row = [undefined, pawn, queen, second];

    expect(takeBack(row, isQueen)).toBe(queen);
    expect(row).toStrictEqual([undefined, pawn, undefined, second]);
  });

  it('ne change rien quand aucune ne convient', () => {
    const row = [undefined, pawn];

    expect(takeBack(row, isQueen)).toBeUndefined();
    expect(row).toStrictEqual([undefined, pawn]);
    // Sans place vide non plus.
    const full = [pawn];
    expect(takeBack(full, isQueen)).toBeUndefined();
    expect(Object.keys(full)).toEqual(['0']);
  });
});
