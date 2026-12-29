import type { Move, Piece, Square } from 'chess.js';
import { type Aside, emptyAside, freePlace, placeOf } from './aside';

/** Ce qu'une main fait en une fois ; un coup en demande un ou plusieurs. */
export type Gesture =
  | { kind: 'remove'; square: Square }
  | { kind: 'move'; from: Square; to: Square }
  | { kind: 'place'; square: Square; piece: Piece };

function squareAt(file: string, rank: string): Square {
  return `${file}${rank}` as Square;
}

/** Les gestes d'un coup de chess.js, dans l'ordre où une main les ferait. */
export function gesturesOf(move: Move): Gesture[] {
  const { from, to, color, promotion } = move;
  const rank = from.charAt(1);
  const gestures: Gesture[] = [];

  if (move.isEnPassant()) {
    // Le pion pris est à côté de celui qui prend, pas sur sa case d'arrivée.
    gestures.push({ kind: 'remove', square: squareAt(to.charAt(0), rank) });
  } else if (move.isCapture()) {
    gestures.push({ kind: 'remove', square: to });
  }

  gestures.push({ kind: 'move', from, to });

  if (promotion) {
    gestures.push(
      { kind: 'remove', square: to },
      { kind: 'place', square: to, piece: { color, type: promotion } },
    );
  }
  if (move.isKingsideCastle()) {
    gestures.push({ kind: 'move', from: squareAt('h', rank), to: squareAt('f', rank) });
  }
  if (move.isQueensideCastle()) {
    gestures.push({ kind: 'move', from: squareAt('a', rank), to: squareAt('d', rank) });
  }
  return gestures;
}

/**
 * Joue un geste sur une position, et sur les pièces sorties de l'échiquier. Un
 * geste impossible lève une erreur : une divergence avec chess.js se voit là où
 * elle naît.
 */
export function applyGesture(
  position: Map<Square, Piece>,
  gesture: Gesture,
  aside: Aside = emptyAside(),
): void {
  switch (gesture.kind) {
    case 'remove': {
      const piece = takeFrom(position, gesture.square);
      const row = aside[piece.color];
      row[freePlace(row)] = piece;
      return;
    }
    case 'move':
      putOn(position, gesture.to, takeFrom(position, gesture.from));
      return;
    case 'place': {
      const { square, piece } = gesture;
      putOn(position, square, piece);
      const row = aside[piece.color];
      const place = placeOf(row, piece.type);
      if (place !== undefined) row[place] = undefined;
    }
  }
}

function takeFrom(position: Map<Square, Piece>, square: Square): Piece {
  const piece = position.get(square);
  if (!piece) throw new Error(`geste impossible : aucune pièce en ${square}`);
  position.delete(square);
  return piece;
}

function putOn(position: Map<Square, Piece>, square: Square, piece: Piece): void {
  if (position.has(square)) throw new Error(`geste impossible : ${square} est occupée`);
  position.set(square, piece);
}
