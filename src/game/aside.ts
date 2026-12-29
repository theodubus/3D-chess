import type { Color, Piece, PieceSymbol } from 'chess.js';

/** Des pièces sorties de l'échiquier, chacune à sa place ; celle d'une pièce rentrée en jeu reste vide. */
export type Row<T> = (T | undefined)[];

/** Les pièces sorties de l'échiquier, prises ou promues, rangées par couleur. */
export type Aside = Record<Color, Row<Piece>>;

export function emptyAside(): Aside {
  return { w: [], b: [] };
}

/** Où se pose la pièce qui sort : à la première place vide, sinon à la suite. */
export function freePlace(row: readonly unknown[]): number {
  const hole = row.indexOf(undefined);
  return hole < 0 ? row.length : hole;
}

/** Où attend une pièce de ce type, pour remplacer un pion promu ; aucune, sinon. */
export function placeOf(row: Readonly<Row<Piece>>, type: PieceSymbol): number | undefined {
  const place = row.findIndex((piece) => piece?.type === type);
  return place < 0 ? undefined : place;
}
