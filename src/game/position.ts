import type { Chess, Piece, Square } from 'chess.js';

/** Les cases occupées et leur pièce, nommées comme chez chess.js. */
export type Position = ReadonlyMap<Square, Piece>;

/** La position que chess.js a sous les yeux, copiée : elle ne suit pas ses coups suivants. */
export function positionOf(chess: Chess): Map<Square, Piece> {
  const position = new Map<Square, Piece>();
  for (const cell of chess.board().flat()) {
    if (cell) position.set(cell.square, { color: cell.color, type: cell.type });
  }
  return position;
}
