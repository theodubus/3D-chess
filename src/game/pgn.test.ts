import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { applyGesture } from './gestures';
import { PgnError, readPgn } from './pgn';
import { positionOf } from './position';
import specialMoves from './special-moves.pgn?raw';

/** Rejoue la partie des deux côtés, et compare à chaque demi-coup. */
function expectSameAsChess(pgn: string, startFen?: string): void {
  const game = readPgn(pgn);
  const chess = new Chess(startFen);
  const position = new Map(game.start);
  expect(position).toEqual(positionOf(chess));

  for (const { san, gestures } of game.plies) {
    chess.move(san, { strict: true });
    for (const gesture of gestures) applyGesture(position, gesture);
    expect(position, san).toEqual(positionOf(chess));
  }
}

describe('la partie de test', () => {
  it('contient, d’après chess.js, les deux roques, une prise en passant, une promotion avec prise et un mat', () => {
    const chess = new Chess();
    chess.loadPgn(specialMoves, { strict: true });
    const moves = chess.history({ verbose: true });

    expect(moves.some((move) => move.isKingsideCastle())).toBe(true);
    expect(moves.some((move) => move.isQueensideCastle())).toBe(true);
    expect(moves.some((move) => move.isEnPassant())).toBe(true);
    expect(moves.some((move) => move.isPromotion() && move.isCapture())).toBe(true);
    expect(chess.isCheckmate()).toBe(true);
  });
});

describe('readPgn', () => {
  it('retrouve la position de chess.js à chaque demi-coup', () => {
    expect(readPgn(specialMoves).plies).toHaveLength(20);
    expectSameAsChess(specialMoves);
  });

  it('part de la position de la balise FEN, au trait des noirs', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 7';
    const pgn = `[FEN "${fen}"]\n\n7... Kd7 8. e4 *`;

    expect(readPgn(pgn).plies.map(({ san }) => san)).toEqual(['Kd7', 'e4']);
    expectSameAsChess(pgn, fen);
  });

  it('lit une partie sans coup, d’où qu’elle parte', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
    const game = readPgn(`[FEN "${fen}"]\n\n*`);

    expect(game.plies).toEqual([]);
    expect(game.start).toEqual(positionOf(new Chess(fen)));
  });

  it('lit commentaires, variantes, annotations et fins de ligne de Windows', () => {
    const pgn = '[Event "x"]\r\n\r\n1. e4 {[%clk 0:03:00]} e5 (1... c5 2. Nf3) 2. Nf3 $1 Nc6!? 1-0\r\n';

    expect(readPgn(pgn).plies.map(({ san }) => san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
  });

  it.each([
    ['un texte vide', ' \n', 'Le PGN est vide.'],
    ['un coup illégal des blancs', '1. e4 e5 2. Nf6 *', 'Coup 2 des blancs illégal : « Nf6 ».'],
    ['un coup illégal des noirs', '1. e4 e5 2. Nf3 Ke4 *', 'Coup 2 des noirs illégal : « Ke4 ».'],
    [
      'un coup illégal, numéroté depuis la balise FEN',
      '[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 7"]\n\n7... Kd7 8. e5 *',
      'Coup 8 des blancs illégal : « e5 ».',
    ],
    [
      'une erreur de syntaxe',
      '[Event "x"]\n\n1. e4 e5\n  2. Nf3 ?? <<\n',
      'PGN illisible à la ligne 4, colonne 10 : « 2. Nf3 ?? << ».',
    ],
    [
      'une seconde partie',
      '1. e4 e5 1-0\n\n[Event "b"]\n\n1. d4 d5 0-1\n',
      'PGN illisible à la ligne 3, colonne 1 : « [Event "b"] ».',
    ],
    [
      'une position de départ impossible',
      '[FEN "4k3/8/8/8 w - - 0 1"]\n\n1. e4 *',
      'La position de départ, dans la balise FEN, est refusée.',
    ],
  ])('refuse %s, et dit où', (_, pgn, message) => {
    expect(() => readPgn(pgn)).toThrow(new PgnError(message));
  });

  it('garde l’erreur de chess.js, qui en dit plus à qui débogue', () => {
    expect(() => readPgn('1. e5 *')).toThrow(
      expect.objectContaining({ cause: new Error('Invalid move in PGN: e5') }),
    );
  });
});
