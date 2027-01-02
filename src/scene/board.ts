import { SQUARES, type Square } from 'chess.js';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// En mètres, comme la table : les cases d'un échiquier de tournoi.
export const BOARD = {
  squareSide: 0.055,
  border: 0.03,
  thickness: 0.02,
  inlay: 0.001,
} as const;

/** Le côté de l'échiquier, cadre compris. */
export const BOARD_SIDE = 8 * BOARD.squareSide + 2 * BOARD.border;

const FILES = 'abcdefgh';

/**
 * Le centre d'une case, là où se pose une pièce, dans le repère de l'échiquier :
 * l'origine sous son centre, les blancs du côté des z positifs.
 */
export function squareCenter(square: Square): Vector3 {
  const file = FILES.indexOf(square.charAt(0));
  const rank = Number(square.charAt(1)) - 1;
  return new Vector3(
    (file - 3.5) * BOARD.squareSide,
    BOARD.thickness,
    (3.5 - rank) * BOARD.squareSide,
  );
}

/** Vrai si une chose ronde de ce rayon, posée là, tient en entier sur l'échiquier, cadre compris. */
export function fitsOnBoard({ x, z }: Vector3, radius: number): boolean {
  return Math.max(Math.abs(x), Math.abs(z)) + radius <= BOARD_SIDE / 2;
}

function isDark(square: Square): boolean {
  return (FILES.indexOf(square.charAt(0)) + Number(square.charAt(1))) % 2 === 1;
}

/** Les dalles de ces cases, d'un seul tenant : l'image les dessine toutes en une fois. */
function slabsOf(squares: readonly Square[], color: number): Mesh {
  const slabs = squares.map((square) => {
    const { x, y, z } = squareCenter(square);
    return new BoxGeometry(BOARD.squareSide, BOARD.inlay, BOARD.squareSide).translate(x, y - BOARD.inlay / 2, z);
  });
  const mesh = new Mesh(mergeGeometries(slabs), new MeshStandardMaterial({ color, roughness: 0.55 }));
  mesh.receiveShadow = true;
  return mesh;
}

/** L'échiquier vide, posé à y = 0 : un cadre, les cases claires et les foncées. */
export function createBoard(): Group {
  const board = new Group();
  board.name = 'board';

  const frameHeight = BOARD.thickness - BOARD.inlay;
  const frame = new Mesh(
    new BoxGeometry(BOARD_SIDE, frameHeight, BOARD_SIDE),
    new MeshStandardMaterial({ color: 0x4b2a18, roughness: 0.5 }),
  );
  frame.name = 'board-frame';
  frame.position.y = frameHeight / 2;
  frame.castShadow = true;
  frame.receiveShadow = true;
  board.add(frame);

  board.add(slabsOf(SQUARES.filter((square) => !isDark(square)), 0xd9b88a));
  board.add(slabsOf(SQUARES.filter(isDark), 0x8a5230));
  return board;
}
