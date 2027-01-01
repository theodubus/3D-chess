import { Chess, SQUARES, type Square } from 'chess.js';
import { Box3, type Group, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD, BOARD_SIDE, createBoard, fitsOnBoard, squareCenter } from './board';

// Les sommets sont en simple précision : au micromètre près.
const PRECISION = 6;

function slab(board: Group, square: Square): Object3D {
  const mesh = board.getObjectByName(`square-${square}`);
  if (!mesh) throw new Error(`case absente : ${square}`);
  return mesh;
}

function brightness(board: Group, square: Square): number {
  const mesh = slab(board, square);
  if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) {
    throw new Error('matière inattendue');
  }
  const { r, g, b } = mesh.material.color;
  return r + g + b;
}

describe('squareCenter', () => {
  it('met a1 à la gauche des blancs, qui ont les z positifs et regardent vers la huitième rangée', () => {
    const forward = squareCenter('a8').sub(squareCenter('a1')).normalize();
    const left = new Vector3(0, 1, 0).cross(forward);

    expect(squareCenter('a1').z).toBeGreaterThan(0);
    expect(forward.z).toBeCloseTo(-1, 9);
    expect(squareCenter('a1').dot(left)).toBeCloseTo(3.5 * BOARD.squareSide, 9);
    expect(squareCenter('h1').dot(left)).toBeCloseTo(-3.5 * BOARD.squareSide, 9);
  });

  it('espace les cases voisines d’un côté de case, autour du centre du plateau', () => {
    expect(squareCenter('e4').x - squareCenter('d4').x).toBeCloseTo(BOARD.squareSide, 9);
    expect(squareCenter('d4').z - squareCenter('d5').z).toBeCloseTo(BOARD.squareSide, 9);
    expect(squareCenter('d4').add(squareCenter('e5')).setY(0).length()).toBeCloseTo(0, 9);
    for (const square of SQUARES) expect(squareCenter(square).y).toBe(BOARD.thickness);
  });
});

describe('fitsOnBoard', () => {
  it('dit si une chose ronde tient en entier sur l’échiquier, cadre compris, de chaque côté', () => {
    const half = BOARD_SIDE / 2;
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const at = (distance: number) => new Vector3(x * distance, 0, z * distance);
      expect(fitsOnBoard(at(half - 0.021), 0.02)).toBe(true);
      expect(fitsOnBoard(at(half - 0.019), 0.02)).toBe(false);
      // Jusqu'au bord, tout juste.
      expect(fitsOnBoard(at(half), 0)).toBe(true);
    }
  });
});

describe('createBoard', () => {
  it('a une case sombre en a1, et les couleurs de chess.js partout', () => {
    const [chess, board] = [new Chess(), createBoard()];
    const shades = new Map(SQUARES.map((square) => [square, brightness(board, square)]));
    const light = brightness(board, 'h1');
    const dark = brightness(board, 'a1');

    expect(dark).toBeLessThan(light);
    for (const [square, shade] of shades) {
      expect(shade, square).toBe(chess.squareColor(square) === 'dark' ? dark : light);
    }
  });

  it('couvre chaque case d’une dalle à sa taille, au niveau où se posent les pièces', () => {
    const board = createBoard();
    for (const square of SQUARES) {
      const box = new Box3().setFromObject(slab(board, square));
      const center = squareCenter(square);

      expect(box.max.y).toBeCloseTo(BOARD.thickness, PRECISION);
      expect(box.min.y).toBeCloseTo(BOARD.thickness - BOARD.inlay, PRECISION);
      expect(box.min.x).toBeCloseTo(center.x - BOARD.squareSide / 2, PRECISION);
      expect(box.max.x).toBeCloseTo(center.x + BOARD.squareSide / 2, PRECISION);
      expect(box.min.z).toBeCloseTo(center.z - BOARD.squareSide / 2, PRECISION);
      expect(box.max.z).toBeCloseTo(center.z + BOARD.squareSide / 2, PRECISION);
    }
  });

  it('a un cadre posé à y = 0, qui dépasse les cases d’un bord et porte leurs dalles', () => {
    const frame = createBoard().getObjectByName('board-frame');
    if (!frame) throw new Error('cadre absent');
    const box = new Box3().setFromObject(frame);
    const half = 4 * BOARD.squareSide + BOARD.border;

    expect(box.min.y).toBeCloseTo(0, PRECISION);
    expect(box.max.y).toBeCloseTo(BOARD.thickness - BOARD.inlay, PRECISION);
    expect(box.min.x).toBeCloseTo(-half, PRECISION);
    expect(box.max.x).toBeCloseTo(half, PRECISION);
    expect(box.min.z).toBeCloseTo(-half, PRECISION);
    expect(box.max.z).toBeCloseTo(half, PRECISION);
  });

  it('reçoit l’ombre des pièces, et porte la sienne sur la table', () => {
    const board = createBoard();
    const frame = board.getObjectByName('board-frame');

    expect(board.name).toBe('board');
    expect(board.children).toHaveLength(65);
    for (const child of board.children) expect(child.receiveShadow).toBe(true);
    expect(frame?.castShadow).toBe(true);
  });
});
