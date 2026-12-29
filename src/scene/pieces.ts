import type { Color, Piece, PieceSymbol } from 'chess.js';
import { type BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { Position } from '../game/position';
import { squareCenter } from './board';
import { createPieceGeometry } from './piece-shapes';

const NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

// Chaque camp regarde l'autre, tourné vers sa droite : le cavalier, de face ou de
// dos, ne se reconnaît pas, et la caméra le voit ainsi de profil.
const FACING: Record<Color, number> = { w: Math.PI / 7, b: (8 * Math.PI) / 7 };

/** Une pièce de la scène, qui sait laquelle elle est. */
export class PieceMesh extends Mesh<BufferGeometry, MeshStandardMaterial> {
  constructor(
    readonly piece: Piece,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
  ) {
    super(geometry, material);
    this.name = `${piece.color === 'w' ? 'white' : 'black'}-${NAMES[piece.type]}`;
    this.rotation.y = FACING[piece.color];
    this.castShadow = true;
    this.receiveShadow = true;
  }
}

/** Les pièces d'une position, chacune sur sa case, dans le repère de l'échiquier. */
export function createPieces(position: Position): Group {
  const pieces = new Group();
  pieces.name = 'pieces';
  const materials = {
    w: new MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.45 }),
    b: new MeshStandardMaterial({ color: 0x3a2c26, roughness: 0.4 }),
  };
  const geometries = new Map<PieceSymbol, BufferGeometry>();

  for (const [square, piece] of position) {
    const geometry = geometries.get(piece.type) ?? createPieceGeometry(piece.type);
    geometries.set(piece.type, geometry);
    const mesh = new PieceMesh(piece, geometry, materials[piece.color]);
    mesh.position.copy(squareCenter(square));
    pieces.add(mesh);
  }
  return pieces;
}
