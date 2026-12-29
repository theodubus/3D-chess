import { Chess, type Piece, SQUARES, type Square } from 'chess.js';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { positionOf } from '../game/position';
import { squareCenter } from './board';
import { PieceMesh, createPieces } from './pieces';

const startingPieces = createPieces(positionOf(new Chess())).children.filter(
  (child) => child instanceof PieceMesh,
);

function find(name: string): PieceMesh {
  const piece = startingPieces.find((mesh) => mesh.name === name);
  if (!piece) throw new Error(`pièce absente : ${name}`);
  return piece;
}

describe('createPieces', () => {
  it('pose chaque pièce d’une position au centre de sa case, et aucune autre', () => {
    const fen = '4k3/P7/8/3n4/8/8/8/R3K3 w - - 0 1';
    const position = positionOf(new Chess(fen));
    const pieces = createPieces(position);
    const seen = new Map<Square, Piece>();
    for (const child of pieces.children) {
      if (!(child instanceof PieceMesh)) throw new Error('objet inattendu parmi les pièces');
      const square = SQUARES.find((name) => squareCenter(name).equals(child.position));
      if (square) seen.set(square, child.piece);
    }

    expect(pieces.name).toBe('pieces');
    expect(pieces.children).toHaveLength(5);
    expect(seen).toEqual(position);
  });

  it('nomme chaque pièce par sa couleur et son type', () => {
    const names = startingPieces.map((piece) => piece.name);
    const count = (name: string) => names.filter((other) => other === name).length;

    for (const color of ['white', 'black']) {
      expect(count(`${color}-pawn`)).toBe(8);
      for (const type of ['rook', 'knight', 'bishop']) expect(count(`${color}-${type}`)).toBe(2);
      for (const type of ['queen', 'king']) expect(count(`${color}-${type}`)).toBe(1);
    }
  });

  it('donne la même forme aux deux couleurs, et une matière plus claire aux blancs', () => {
    const white = find('white-queen');
    const black = find('black-queen');
    const { r, g, b } = white.material.color;

    expect(white.geometry).toBe(black.geometry);
    expect(white.geometry).not.toBe(find('white-king').geometry);
    expect(r + g + b).toBeGreaterThan(
      5 * (black.material.color.r + black.material.color.g + black.material.color.b),
    );
  });

  it('tourne chaque camp vers l’autre, de trois quarts', () => {
    const facing = (name: string) => new Vector3(1, 0, 0).applyEuler(find(name).rotation);

    expect(facing('white-knight').z).toBeLessThan(-0.3);
    expect(facing('black-knight').z).toBeGreaterThan(0.3);
    expect(Math.abs(facing('white-knight').x)).toBeGreaterThan(0.7);
    expect(facing('white-knight').add(facing('black-knight')).length()).toBeCloseTo(0, 9);
  });

  it('porte et reçoit des ombres', () => {
    for (const piece of startingPieces) {
      expect(piece.castShadow).toBe(true);
      expect(piece.receiveShadow).toBe(true);
    }
  });
});
