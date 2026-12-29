import { Chess, type Color, type Piece } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { applyGesture } from './gestures';
import { PgnError, asideAfter, positionAfter, readPgn } from './pgn';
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

  it('lit une partie analysée, avec ses commentaires de suite et ses variantes commentées', () => {
    const pgn =
      '1. d4 { [%clk 0:01:00] } 1... d5?! { Inexact. } { [%clk 0:01:00] } (1... Nf6 { mieux } { oui }) 2. c4 ; fin\n; de ligne\n*';

    expect(readPgn(pgn).plies.map(({ san }) => san)).toEqual(['d4', 'd5', 'c4']);
  });

  it('numérote les demi-coups comme chess.js, et dit qui les joue', () => {
    const numbers = (pgn: string) => readPgn(pgn).plies.map(({ number, color }) => [number, color]);

    expect(numbers('1. e4 e5 2. Nf3 *')).toEqual([[1, 'w'], [1, 'b'], [2, 'w']]);
    expect(numbers('[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 7"]\n\n7... Kd7 8. e4 *')).toEqual([
      [7, 'b'],
      [8, 'w'],
    ]);
  });

  it('ne cite d’une longue ligne que les abords de l’erreur', () => {
    const moves = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 ';
    const message = (pgn: string) => {
      try {
        readPgn(pgn);
      } catch (error) {
        return error instanceof PgnError ? error.message : undefined;
      }
      return undefined;
    };

    expect(message(`${moves}<< 5. O-O Be7 6. Re1 b5 7. Bb3 d6 *`)).toBe(
      'PGN illisible à la ligne 1, colonne 42 : « …Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 << 5. O-O Be7 6. Re1 b5 7. Bb3… ».',
    );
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
    [
      'un roque que la balise FEN permet sans tour',
      '[FEN "4k3/8/8/8/8/8/8/4K3 w K - 0 1"]\n\n1. O-O *',
      'La position de départ, dans la balise FEN, est refusée.',
    ],
  ])('refuse %s, et dit où', (_, pgn, message) => {
    expect(() => readPgn(pgn)).toThrow(new PgnError(message));
  });

  it('ne coupe pas une ligne qui finit juste après les abords de l’erreur', () => {
    const line = `1. e4 << ${'x'.repeat(28)}`;

    expect(() => readPgn(line)).toThrow(new PgnError(`PGN illisible à la ligne 1, colonne 7 : « ${line} ».`));
    expect(() => readPgn(`${line}x`)).toThrow(`« ${line}… »`);
  });

  it('accuse la parenthèse jamais fermée, pas les commentaires d’avant', () => {
    expect(() => readPgn('1. e4 { a } { b } e5\n2. Nf3 (2. d4 exd4')).toThrow(
      new PgnError('PGN illisible à la ligne 2, colonne 8 : « 2. Nf3 (2. d4 exd4 ».'),
    );
  });

  it('garde la cause d’un départ impossible', () => {
    expect(() => readPgn('[FEN "4k3/8/8/8/8/8/8/4K3 w K - 0 1"]\n\n1. O-O *')).toThrow(
      expect.objectContaining({ cause: new Error('geste impossible : aucune pièce en h1') }),
    );
  });

  it('garde l’erreur de chess.js, qui en dit plus à qui débogue', () => {
    expect(() => readPgn('1. e5 *')).toThrow(
      expect.objectContaining({ cause: new Error('Invalid move in PGN: e5') }),
    );
  });
});

describe('positionAfter', () => {
  it('donne la position de chess.js après chaque nombre de demi-coups', () => {
    const game = readPgn(specialMoves);
    const chess = new Chess();

    expect(positionAfter(game, 0)).toEqual(positionOf(chess));
    for (const [index, { san }] of game.plies.entries()) {
      chess.move(san, { strict: true });
      expect(positionAfter(game, index + 1), san).toEqual(positionOf(chess));
    }
    expect(game.start).toEqual(positionOf(new Chess()));
  });
});

describe('asideAfter', () => {
  it('range, dans l’ordre où elles sortent, les pièces que chess.js dit prises ou promues', () => {
    const game = readPgn(specialMoves);
    const chess = new Chess();
    chess.loadPgn(specialMoves);
    const expected: Record<Color, Piece[]> = { w: [], b: [] };
    expect(asideAfter(game, 0)).toEqual(expected);

    for (const [index, move] of chess.history({ verbose: true }).entries()) {
      const other = move.color === 'w' ? 'b' : 'w';
      if (move.captured) expected[other].push({ color: other, type: move.captured });
      if (move.promotion) expected[move.color].push({ color: move.color, type: 'p' });
      expect(asideAfter(game, index + 1), move.san).toEqual(expected);
    }
    expect(expected.w).toHaveLength(2);
    expect(expected.b).toHaveLength(4);
  });

  it('reprend la dame prise quand un pion se promeut, et laisse sa place vide', () => {
    const start = '4k3/P7/8/8/8/8/3r4/K2Q4 b - - 0 1';
    const game = readPgn(`[SetUp "1"]\n[FEN "${start}"]\n\n1... Rxd1+ 2. Kb2 Ke7 3. a8=Q Rd8 4. Qxd8+ Kxd8 *`);
    const queen = { color: 'w', type: 'q' };
    const pawn = { color: 'w', type: 'p' };

    expect(asideAfter(game, 1).w).toEqual([queen]);
    expect(asideAfter(game, 4).w).toEqual([undefined, pawn]);
    expect(asideAfter(game, 7)).toEqual({ w: [queen, pawn], b: [{ color: 'b', type: 'r' }] });
  });
});
