import { Chess, type Piece, type Square } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { emptyAside } from './aside';
import { applyGesture, gesturesOf } from './gestures';

/** Les gestes du dernier de ces coups, joués par chess.js depuis une position. */
function lastGestures(sans: string[], fen?: string) {
  const chess = new Chess(fen);
  const moves = sans.map((san) => chess.move(san));
  const last = moves.at(-1);
  if (!last) throw new Error('aucun coup');
  return gesturesOf(last);
}

describe('gesturesOf', () => {
  it('déplace la pièce d’un coup simple', () => {
    expect(lastGestures(['Nf3'])).toEqual([{ kind: 'move', from: 'g1', to: 'f3' }]);
  });

  it('retire la pièce prise avant de poser celle qui prend', () => {
    expect(lastGestures(['e4', 'd5', 'exd5'])).toEqual([
      { kind: 'remove', square: 'd5' },
      { kind: 'move', from: 'e4', to: 'd5' },
    ]);
  });

  it.each([
    ['blancs', ['e4', 'a6', 'e5', 'd5', 'exd6'], 'd5', 'e5', 'd6'],
    ['noirs', ['a3', 'd5', 'a4', 'd4', 'e4', 'dxe3'], 'e4', 'd4', 'e3'],
  ])('retire le pion pris en passant à côté de sa case d’arrivée : %s', (_, sans, taken, from, to) => {
    expect(lastGestures(sans)).toEqual([
      { kind: 'remove', square: taken },
      { kind: 'move', from, to },
    ]);
  });

  it.each([
    ['petit roque blanc', 'w', 'O-O', 'e1', 'g1', 'h1', 'f1'],
    ['grand roque blanc', 'w', 'O-O-O', 'e1', 'c1', 'a1', 'd1'],
    ['petit roque noir', 'b', 'O-O', 'e8', 'g8', 'h8', 'f8'],
    ['grand roque noir', 'b', 'O-O-O', 'e8', 'c8', 'a8', 'd8'],
  ])('déplace le roi, puis la tour : %s', (_, turn, san, king, kingTo, rook, rookTo) => {
    expect(lastGestures([san], `r3k2r/8/8/8/8/8/8/R3K2R ${turn} KQkq - 0 1`)).toEqual([
      { kind: 'move', from: king, to: kingTo },
      { kind: 'move', from: rook, to: rookTo },
    ]);
  });

  it('avance le pion promu, le retire, puis pose la nouvelle pièce', () => {
    expect(lastGestures(['a1=N'], '4k3/8/8/8/8/8/p7/4K3 b - - 0 1')).toEqual([
      { kind: 'move', from: 'a2', to: 'a1' },
      { kind: 'remove', square: 'a1' },
      { kind: 'place', square: 'a1', piece: { color: 'b', type: 'n' } },
    ]);
  });
});

describe('applyGesture', () => {
  const knight: Piece = { color: 'w', type: 'n' };
  const pawn: Piece = { color: 'b', type: 'p' };
  const position = () => new Map<Square, Piece>([['g1', knight], ['e5', pawn]]);

  it('retire, déplace et pose', () => {
    const played = position();
    applyGesture(played, { kind: 'remove', square: 'e5' });
    applyGesture(played, { kind: 'move', from: 'g1', to: 'f3' });
    applyGesture(played, { kind: 'place', square: 'a8', piece: pawn });

    expect(played).toEqual(new Map([['f3', knight], ['a8', pawn]]));
  });

  it('range les pièces retirées par couleur, à la suite, et reprend celle qui revient', () => {
    const played = position();
    const aside = emptyAside();
    applyGesture(played, { kind: 'remove', square: 'g1' }, aside);
    applyGesture(played, { kind: 'remove', square: 'e5' }, aside);
    expect(aside).toEqual({ w: [knight], b: [pawn] });

    applyGesture(played, { kind: 'place', square: 'b8', piece: knight }, aside);
    applyGesture(played, { kind: 'place', square: 'c8', piece: knight }, aside);
    expect(aside).toEqual({ w: [undefined], b: [pawn] });

    applyGesture(played, { kind: 'remove', square: 'b8' }, aside);
    applyGesture(played, { kind: 'remove', square: 'c8' }, aside);
    expect(aside).toEqual({ w: [knight, knight], b: [pawn] });
  });

  it.each([
    ['retirer d’une case vide', { kind: 'remove', square: 'a1' }, 'a1'],
    ['déplacer depuis une case vide', { kind: 'move', from: 'b1', to: 'c3' }, 'b1'],
    ['déplacer vers une case occupée', { kind: 'move', from: 'g1', to: 'e5' }, 'e5'],
    ['poser sur une case occupée', { kind: 'place', square: 'g1', piece: pawn }, 'g1'],
  ] as const)('refuse un geste impossible, et dit la case : %s', (_, gesture, square) => {
    expect(() => {
      applyGesture(position(), gesture);
    }).toThrow(new RegExp(`geste impossible.*${square}`));
  });
});
