import type { Color, Piece, PieceSymbol, Square } from 'chess.js';
import { type BufferGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { Gesture } from '../game/gestures';
import type { Position } from '../game/position';
import { BOARD, BOARD_SIDE, squareCenter } from './board';
import { type Carry, carryPose, carrySteps, planCarry } from './carry';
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

// Où attendent, à côté de l'échiquier, les pièces qui en sortent ou y entrent.
const BESIDE = 5.5 * BOARD.squareSide;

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

/** La forme d'un type de pièce, que partagent toutes celles de ce type. */
interface Form {
  geometry: BufferGeometry;
  height: number;
  /** La place qu'elle prend sur la table, vue de dessus, d'où qu'on la tourne. */
  radius: number;
}

/** Le geste en cours : la pièce portée, son trajet, et la case où elle finit. */
interface Carrying {
  mesh: PieceMesh;
  carry: Carry;
  /** Absente quand la pièce quitte l'échiquier. */
  landing?: Square;
  step: number;
  steps: number;
}

/**
 * Les pièces sur l'échiquier, dans son repère. Elles jouent un geste à la fois,
 * par pas de `STEP_SECONDS` : elles ignorent l'heure, et qui mène la partie.
 */
export class PieceSet extends Group {
  private readonly forms = new Map<PieceSymbol, Form>();
  private readonly materials = {
    w: new MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.45 }),
    b: new MeshStandardMaterial({ color: 0x3a2c26, roughness: 0.4 }),
  };
  private readonly standing = new Map<Square, PieceMesh>();
  private carrying: Carrying | undefined;

  /** Pose d'un coup cette position ; un geste en cours est abandonné. */
  show(position: Position): void {
    this.clear();
    this.standing.clear();
    this.carrying = undefined;
    for (const [square, piece] of position) {
      const mesh = this.enter(piece);
      mesh.position.copy(squareCenter(square));
      this.standing.set(square, mesh);
    }
  }

  /**
   * Commence un geste, que `step` fait avancer. Un geste impossible lève une
   * erreur : la scène ne s'écarte pas de la partie en silence.
   */
  begin(gesture: Gesture): void {
    if (this.carrying) throw new Error('geste impossible : un autre est en cours');
    switch (gesture.kind) {
      case 'remove': {
        const mesh = this.pick(gesture.square);
        this.carry(mesh, mesh.position, besideBoard(gesture.square), { scaleTo: 0 });
        return;
      }
      case 'move': {
        this.expectFree(gesture.to);
        const mesh = this.pick(gesture.from);
        this.carry(mesh, mesh.position, squareCenter(gesture.to), { landing: gesture.to });
        return;
      }
      case 'place': {
        const { square, piece } = gesture;
        this.expectFree(square);
        const landing = { landing: square, scaleFrom: 0 };
        this.carry(this.enter(piece), besideBoard(square), squareCenter(square), landing);
      }
    }
  }

  /** Avance le geste d'un pas ; rend vrai au pas qui le finit, et à lui seul. */
  step(): boolean {
    const { carrying } = this;
    if (!carrying) return false;
    carrying.step += 1;
    pose(carrying);
    if (carrying.step < carrying.steps) return false;

    if (carrying.landing) this.standing.set(carrying.landing, carrying.mesh);
    else this.remove(carrying.mesh);
    this.carrying = undefined;
    return true;
  }

  private carry(
    mesh: PieceMesh,
    from: Vector3,
    to: Vector3,
    { landing, scaleFrom = 1, scaleTo = 1 }: { landing?: Square } & Partial<Carry>,
  ): void {
    const plan = planCarry(from.clone(), to, this.topUnder(mesh.piece));
    const carry = { ...plan, scaleFrom, scaleTo };
    this.carrying = { mesh, carry, landing, step: 0, steps: carrySteps(carry) };
    pose(this.carrying);
  }

  /**
   * Jusqu'où monte, à chaque endroit, ce que cette pièce y toucherait : une autre
   * pièce, l'échiquier, ou rien que la table. Seule la vraie place des pièces
   * compte : un fou passe entre deux pions sans les survoler.
   */
  private topUnder({ type }: Piece): (at: Vector3) => number {
    const { radius } = this.formOf(type);
    return ({ x, z }) => {
      const overBoard = Math.max(Math.abs(x), Math.abs(z)) < BOARD_SIDE / 2 + radius;
      let top = overBoard ? BOARD.thickness : 0;
      for (const { piece, position } of this.standing.values()) {
        const other = this.formOf(piece.type);
        if (Math.hypot(x - position.x, z - position.z) >= radius + other.radius) continue;
        top = Math.max(top, position.y + other.height);
      }
      return top;
    };
  }

  private enter(piece: Piece): PieceMesh {
    const mesh = new PieceMesh(piece, this.formOf(piece.type).geometry, this.materials[piece.color]);
    this.add(mesh);
    return mesh;
  }

  private formOf(type: PieceSymbol): Form {
    const known = this.forms.get(type);
    if (known) return known;
    const geometry = createPieceGeometry(type);
    const form = { geometry, ...extentOf(geometry) };
    this.forms.set(type, form);
    return form;
  }

  private pick(square: Square): PieceMesh {
    const mesh = this.standing.get(square);
    if (!mesh) throw new Error(`geste impossible : aucune pièce en ${square}`);
    this.standing.delete(square);
    return mesh;
  }

  private expectFree(square: Square): void {
    if (this.standing.has(square)) throw new Error(`geste impossible : ${square} est occupée`);
  }
}

/** La hauteur d'une forme posée à y = 0, et son plus grand rayon autour de son axe. */
function extentOf(geometry: BufferGeometry): { height: number; radius: number } {
  const vertices = geometry.getAttribute('position');
  let height = 0;
  let radius = 0;
  for (let index = 0; index < vertices.count; index += 1) {
    height = Math.max(height, vertices.getY(index));
    radius = Math.max(radius, Math.hypot(vertices.getX(index), vertices.getZ(index)));
  }
  return { height, radius };
}

function pose({ mesh, carry, step, steps }: Carrying): void {
  const { position, scale } = carryPose(carry, step / steps);
  mesh.position.copy(position);
  mesh.scale.setScalar(scale);
}

/** Sur la table, du côté de l'échiquier le plus proche de cette case. */
function besideBoard(square: Square): Vector3 {
  const { x, z } = squareCenter(square);
  return new Vector3(Math.sign(x) * BESIDE, 0, z);
}

/** Les pièces d'une position, chacune sur sa case, dans le repère de l'échiquier. */
export function createPieces(position: Position): PieceSet {
  const pieces = new PieceSet();
  pieces.name = 'pieces';
  pieces.show(position);
  return pieces;
}
