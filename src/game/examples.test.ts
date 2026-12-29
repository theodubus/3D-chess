import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { EXAMPLES } from './examples';
import { positionAfter, readPgn } from './pgn';
import { positionOf } from './position';

/** La partie lue par chess.js seul, sans rien de ce projet. */
function loaded(pgn: string) {
  const chess = new Chess();
  chess.loadPgn(pgn);
  return chess;
}
const known = EXAMPLES.filter(({ name }) => name !== 'Coups spéciaux');

describe('EXAMPLES', () => {
  it('propose au moins trois parties connues, toutes différentes', () => {
    expect(known.length).toBeGreaterThanOrEqual(3);
    expect(EXAMPLES.at(-1)?.about).toBe('Roques, prise en passant, promotion');
    expect(new Set(EXAMPLES.map(({ name }) => name)).size).toBe(EXAMPLES.length);
    expect(new Set(EXAMPLES.map(({ pgn }) => pgn)).size).toBe(EXAMPLES.length);
  });

  it.each(EXAMPLES)('$name se lit de bout en bout, comme chess.js la lit', ({ pgn }) => {
    const chess = loaded(pgn);
    const game = readPgn(pgn);

    expect(game.plies.map(({ san }) => san)).toEqual(chess.history());
    expect(game.plies.length).toBeGreaterThan(18);
    expect(positionAfter(game, game.plies.length)).toEqual(positionOf(chess));
  });

  it.each(known)('$name dit ses joueurs et sa date comme son PGN, qui note sa source', ({ name, about, pgn }) => {
    const tags = loaded(pgn).getHeaders();
    const [players = '', year] = about.split(', ');

    expect(tags.Event).toBe(name);
    expect(year).toBe(tags.Date?.slice(0, 4));
    const [white = '', black = ''] = players.split(' – ');
    expect(tags.White).toContain(white);
    for (const player of black.split(' et ')) expect(tags.Black).toContain(player);
    expect(tags.Source).toMatch(/paquet .+\.(pgn|md|html)/i);
  });

  it.each(known)('$name finit comme le dit son résultat : un mat, ou un abandon', ({ name, pgn }) => {
    const chess = loaded(pgn);

    expect(chess.getHeaders().Result).toBe('1-0');
    // Kasparov a abandonné ; les trois autres vont jusqu'au mat.
    expect(chess.isCheckmate()).toBe(name !== 'Deep Blue bat Kasparov');
    expect(chess.turn()).toBe('b');
  });

  it('retrouve, avant leur combinaison, les positions d’une source indépendante', () => {
    // pychess 1.0.4, learn/puzzles : les exercices tirés de ces trois parties.
    const seen = [
      ['L’Immortelle', 40, 'r1b1k1nr/p2p1ppp/n2B4/1p1NPN1P/6P1/3P1Q2/P1P1K3/q5b1'],
      ['La Toujours verte', 40, '1r2k1r1/pbppnp1p/1b3P2/8/Q7/B1PB1q2/P4PPP/3R2K1'],
      ['La partie de l’Opéra', 30, '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4'],
    ] as const;
    for (const [name, plies, placement] of seen) {
      const chess = new Chess();
      const moves = loaded(EXAMPLES.find((example) => example.name === name)?.pgn ?? '').history();
      for (const san of moves.slice(0, plies)) chess.move(san);
      expect(chess.fen().split(' ')[0], name).toBe(placement);
    }
  });
});
