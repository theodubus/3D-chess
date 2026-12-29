import { Chess, SQUARES } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { positionOf } from './position';

describe('positionOf', () => {
  it('donne, case par case, les pièces de chess.js', () => {
    const chess = new Chess();
    const position = positionOf(chess);

    expect(position.size).toBe(32);
    for (const square of SQUARES) expect(position.get(square)).toEqual(chess.get(square));
  });

  it('ne suit pas les coups joués ensuite', () => {
    const chess = new Chess();
    const position = positionOf(chess);
    chess.move('e4');

    expect(position.get('e2')).toEqual({ color: 'w', type: 'p' });
    expect(position.has('e4')).toBe(false);
  });
});
