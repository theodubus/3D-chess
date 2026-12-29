import type { Color, Piece } from 'chess.js';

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

/** Reprend la première pièce qui convient, pour remplacer un pion promu, s'il en attend une. */
export function takeBack<T>(row: Row<T>, suits: (piece: T) => boolean): T | undefined {
  const piece = row.find((waiting) => waiting !== undefined && suits(waiting));
  if (piece !== undefined) row[row.indexOf(piece)] = undefined;
  return piece;
}
