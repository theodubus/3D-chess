import type { Color, Piece, PieceSymbol, Square } from 'chess.js';
import { type BufferGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { type Aside, type Row, emptyAside, freePlace, placeOf } from '../game/aside';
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

// Où se posent les pièces sorties de l'échiquier : en files le long de son bord,
// serrées sans se toucher.
const ASIDE = { fromBoard: 0.035, fromMiddle: 0.03, spacing: 0.048, perFile: 6 };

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

/** Le geste en cours : la pièce portée, son trajet, et ce qui arrive quand elle se pose. */
interface Carrying {
  mesh: PieceMesh;
  carry: Carry;
  land: () => void;
  step: number;
  steps: number;
}

/**
 * Les pièces sur l'échiquier, dans son repère. Elles jouent un geste à la fois,
 * par pas de `STEP_SECONDS` : elles ignorent l'heure, et qui mène la partie.
 */
export class PieceSet extends Group {
  /** Les pièces sorties de l'échiquier, posées sur la table ; dans le même repère. */
  readonly aside = new Group();
  private rows: Record<Color, Row<PieceMesh>> = { w: [], b: [] };
  private readonly forms = new Map<PieceSymbol, Form>();
  private readonly materials = {
    w: new MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.45 }),
    b: new MeshStandardMaterial({ color: 0x3a2c26, roughness: 0.4 }),
  };
  private readonly standing = new Map<Square, PieceMesh>();
  private carrying: Carrying | undefined;

  constructor() {
    super();
    this.name = 'pieces';
    this.aside.name = 'aside';
  }

  /** Pose d'un coup cette position et ces pièces sorties ; un geste en cours est abandonné. */
  show(position: Position, aside: Aside = emptyAside()): void {
    this.clear();
    this.aside.clear();
    this.standing.clear();
    this.carrying = undefined;
    const layOut = (piece: Piece | undefined, place: number) => {
      if (!piece) return undefined;
      const mesh = this.create(piece);
      mesh.position.copy(asidePlace(piece.color, place));
      this.aside.add(mesh);
      return mesh;
    };
    this.rows = { w: aside.w.map(layOut), b: aside.b.map(layOut) };
    for (const [square, piece] of position) {
      const mesh = this.create(piece);
      this.add(mesh);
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
        const { color } = mesh.piece;
        const row = this.rows[color];
        const place = freePlace(row);
        this.carry(mesh, asidePlace(color, place), () => {
          row[place] = mesh;
          this.aside.add(mesh);
        });
        return;
      }
      case 'move': {
        this.expectFree(gesture.to);
        this.carryTo(gesture.to, this.pick(gesture.from));
        return;
      }
      case 'place': {
        const { square, piece } = gesture;
        this.expectFree(square);
        const waiting = this.takeBack(piece);
        const mesh = waiting ?? this.create(piece);
        if (!waiting) mesh.position.copy(asidePlace(piece.color, freePlace(this.rows[piece.color])));
        this.add(mesh);
        this.carryTo(square, mesh, waiting ? 1 : 0);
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

    carrying.land();
    this.carrying = undefined;
    return true;
  }

  private carryTo(square: Square, mesh: PieceMesh, scaleFrom = 1): void {
    const land = () => this.standing.set(square, mesh);
    this.carry(mesh, squareCenter(square), land, scaleFrom);
  }

  private carry(mesh: PieceMesh, to: Vector3, land: () => void, scaleFrom = 1): void {
    const plan = planCarry(mesh.position.clone(), to, this.topUnder(mesh.piece));
    const carry = { ...plan, scaleFrom };
    this.carrying = { mesh, carry, land, step: 0, steps: carrySteps(carry) };
    pose(this.carrying);
  }

  /**
   * Jusqu'où monte, à chaque endroit, ce que cette pièce y toucherait : une autre
   * pièce, l'échiquier, ou rien que la table. Seule la vraie place des pièces
   * compte : un fou passe entre deux pions sans les survoler.
   */
  private topUnder({ type }: Piece): (at: Vector3) => number {
    const { radius } = this.formOf(type);
    const laidAside = Object.values(this.rows).flat().filter((mesh) => mesh !== undefined);
    const others = [...this.standing.values(), ...laidAside];
    return ({ x, z }) => {
      const overBoard = Math.max(Math.abs(x), Math.abs(z)) < BOARD_SIDE / 2 + radius;
      let top = overBoard ? BOARD.thickness : 0;
      for (const { piece, position } of others) {
        const other = this.formOf(piece.type);
        if (Math.hypot(x - position.x, z - position.z) >= radius + other.radius) continue;
        top = Math.max(top, position.y + other.height);
      }
      return top;
    };
  }

  private create(piece: Piece): PieceMesh {
    return new PieceMesh(piece, this.formOf(piece.type).geometry, this.materials[piece.color]);
  }

  /** Reprend sur la table une pièce comme celle-ci, s'il en attend une. */
  private takeBack({ color, type }: Piece): PieceMesh | undefined {
    const row = this.rows[color];
    const place = placeOf(row.map((mesh) => mesh?.piece), type);
    if (place === undefined) return undefined;
    const mesh = row[place];
    row[place] = undefined;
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

/**
 * Où se pose sur la table une pièce de cette couleur, à cette place : à la droite de
 * l'adversaire, qui l'a prise, du milieu de l'échiquier vers lui.
 */
export function asidePlace(color: Color, place: number): Vector3 {
  // Les blancs, qui prennent les noires, ont les z positifs, et les x positifs à leur droite.
  const side = color === 'b' ? 1 : -1;
  const file = Math.floor(place / ASIDE.perFile);
  const x = BOARD_SIDE / 2 + ASIDE.fromBoard + file * ASIDE.spacing;
  const z = ASIDE.fromMiddle + (place % ASIDE.perFile) * ASIDE.spacing;
  return new Vector3(side * x, 0, side * z);
}

/** Les pièces d'une position, chacune sur sa case, dans le repère de l'échiquier. */
export function createPieces(position: Position): PieceSet {
  const pieces = new PieceSet();
  pieces.show(position);
  return pieces;
}
