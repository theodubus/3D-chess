import type { Color, Piece, PieceSymbol, Square } from 'chess.js';
import { type BufferGeometry, Group, Mesh, MeshStandardMaterial, type Path, Vector3 } from 'three';
import { type Aside, type Row, emptyAside, freePlace, takeBack } from '../game/aside';
import type { Gesture } from '../game/gestures';
import type { Position } from '../game/position';
import { STEP_SECONDS } from '../game/steps';
import { BOARD, BOARD_SIDE, squareCenter } from './board';
import {
  type Carry,
  type Extent,
  GAP,
  HAND,
  carryPose,
  carrySteps,
  planCarry,
  planExit,
  wayBehind,
} from './carry';
import { createPieceGeometry } from './piece-shapes';
import type { Hand } from './settings';

// À une main, la pièce prise ne bouge que si les doigts l'atteignent, et vite.
const NEAR = 0.05;
const QUICK = 0.08;
// Elle arrive aussi moins vite que sur une case vide : les doigts ont deux pièces à placer.
const CAREFUL = 0.55;
/** Le temps de passer de la pièce posée à celle qu'on vient de prendre, en pas. */
export const SHIFT_STEPS = Math.round(0.16 / STEP_SECONDS);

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

/** La forme d'un type de pièce, et sa place : toutes celles de ce type les partagent. */
interface Form extends Extent {
  geometry: BufferGeometry;
}

/** Une pièce portée : son trajet, et ce qui arrive quand elle se pose. */
interface Carrying {
  mesh: PieceMesh;
  carry: Carry;
  land: () => void;
  /** Le pas où elle en est ; négatif tant qu'elle attend de partir. */
  step: number;
  steps: number;
}

/**
 * Les pièces sur l'échiquier, dans son repère. Elles jouent un geste à la fois, ou
 * les deux d'une prise ensemble, par pas de `STEP_SECONDS` : elles ignorent l'heure,
 * et qui mène la partie.
 */
export class PieceSet extends Group {
  /** Les pièces sorties de l'échiquier, posées sur la table ; dans le même repère. */
  readonly aside = new Group();
  /** La main qui porte les pièces, lue au début de chaque geste : la changer change le suivant. */
  hand: Hand = HAND;
  private rows: Record<Color, Row<PieceMesh>> = { w: [], b: [] };
  private readonly forms = new Map<PieceSymbol, Form>();
  private readonly materials = {
    w: new MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.45 }),
    b: new MeshStandardMaterial({ color: 0x3a2c26, roughness: 0.4 }),
  };
  private standing = new Map<Square, PieceMesh>();
  /** Les pièces en l'air ; d'une prise, celle qui prend, puis l'autre. */
  private carrying: Carrying[] = [];
  /** Le second geste d'une prise, déjà mené avec le premier, tant qu'on ne l'a pas commencé. */
  private ahead: Gesture | undefined;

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
    this.carrying = [];
    this.ahead = undefined;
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
   * Commence un geste, que `step` fait avancer. Retirer une pièce pour en avancer une
   * autre, `following`, c'est une prise, et les deux gestes se mènent ensemble : le
   * premier finit quand la pièce prise quitte sa case, et le second, à commencer
   * aussitôt, quand tout est posé. Un geste impossible lève une erreur : la scène ne
   * s'écarte pas de la partie en silence. `byHand` : une seule main mène les deux
   * pièces d'une prise, l'une après l'autre.
   */
  begin(gesture: Gesture, following?: Gesture, byHand = false): void {
    if (gesture === this.ahead) {
      this.ahead = undefined;
      return;
    }
    if (this.carrying.length > 0) throw new Error('geste impossible : un autre est en cours');
    switch (gesture.kind) {
      case 'remove': {
        if (following?.kind === 'move') {
          if (byHand) this.captureByHand(gesture.square, following.from, following.to);
          else this.capture(gesture.square, following.from, following.to);
          this.ahead = following;
          return;
        }
        const mesh = pick(this.standing, gesture.square);
        const { to, land } = this.wayOut(mesh);
        this.carry(mesh, this.planTo(to, mesh), land);
        return;
      }
      case 'move': {
        expectFree(this.standing, gesture.to);
        const mesh = pick(this.standing, gesture.from);
        this.carryTo(gesture.to, mesh, { way: this.castlingWay(mesh, squareCenter(gesture.to)) });
        return;
      }
      case 'place': {
        const { square, piece } = gesture;
        expectFree(this.standing, square);
        const row = this.rows[piece.color];
        const waiting = takeBack(row, (mesh) => mesh.piece.type === piece.type);
        const mesh = waiting ?? this.create(piece);
        if (!waiting) mesh.position.copy(asidePlace(piece.color, freePlace(row)));
        this.add(mesh);
        this.carryTo(square, mesh, { scaleFrom: waiting ? 1 : 0 });
      }
    }
  }

  /** Avance le geste d'un pas ; rend vrai au pas qui le finit, et à lui seul. */
  step(): boolean {
    const last = this.carrying.at(-1);
    if (!last) return false;
    for (const carrying of this.carrying) {
      carrying.step += 1;
      pose(carrying);
      if (carrying.step === carrying.steps) carrying.land();
    }
    this.carrying = this.carrying.filter(({ step, steps }) => step < steps);
    return this.ahead ? last.step === 1 : this.carrying.length === 0;
  }

  /** Les pièces en l'air, dans l'ordre où une main les mène. */
  get inAir(): PieceMesh[] {
    return this.carrying.map(({ mesh }) => mesh);
  }

  /** Vrai si ce geste est déjà mené avec le précédent. */
  leads(gesture: Gesture): boolean {
    return gesture === this.ahead;
  }

  /** La couleur de qui fait ce geste : pour une prise, celle de la pièce qui prend. */
  moverOf(gesture: Gesture, following?: Gesture): Color | undefined {
    if (gesture.kind === 'place') return gesture.piece.color;
    const from = following?.kind === 'move' ? following.from : undefined;
    return this.standing.get(from ?? (gesture.kind === 'move' ? gesture.from : gesture.square))?.piece
      .color;
  }

  /**
   * Une prise d'une seule main : elle mène la pièce qui prend, les derniers doigts
   * soulèvent l'autre juste à côté, et elle repart avec elle vers la table.
   */
  private captureByHand(square: Square, from: Square, to: Square): void {
    const taken = pick(this.standing, square);
    const taker = pick(this.standing, from);
    expectFree(this.standing, to);
    let moving = 2;
    const settle = () => {
      moving -= 1;
      if (moving > 0) return;
      const out = this.wayOut(taken);
      this.carry(taken, this.planTo(out.to, taken), out.land, SHIFT_STEPS);
    };
    const hand = { ...this.hand, travel: CAREFUL * this.hand.travel };
    const carry = { ...this.planTo(squareCenter(to), taker), hand };
    this.carry(taker, carry, () => {
      this.standing.set(to, taker);
      settle();
    });
    // En passant, la pièce prise ne gêne pas : elle attend sur sa case.
    if (square !== to) {
      settle();
      return;
    }
    const form = this.formOf(taken.piece.type);
    const { carry: aside, delay } = planExit(
      taken.position.clone(),
      this.besideFor(taken, taker, carry.from),
      this.topUnder(taken.piece),
      form,
      { ...this.formOf(taker.piece.type), carry },
      { near: NEAR, hand: { ...this.hand, handling: QUICK } },
    );
    this.carry(taken, aside, settle, delay);
  }

  /**
   * Où la main garde la pièce prise pendant qu'elle pose l'autre : tout contre, du côté
   * des derniers doigts, au plus bas, et pas là d'où l'autre arrive.
   */
  private besideFor(taken: PieceMesh, taker: PieceMesh, from: Vector3): Vector3 {
    const at = taken.position;
    const top = this.topUnder(taken.piece);
    const apart = this.formOf(taken.piece.type).radius + this.formOf(taker.piece.type).radius + 2 * GAP;
    const coming = from.clone().sub(at).setY(0).normalize();
    const places = [0, 0.35, -0.35, 0.7, -0.7, 1.05, 1.4, 2.4, 2.8, Math.PI].map((turn) => {
      const side = new Vector3(Math.cos(turn), 0, Math.sin(turn));
      const place = at.clone().addScaledVector(side, apart);
      place.y = top(place) + this.hand.clearance / 1000;
      // Un centimètre plus haut vaut mieux que barrer la route de l'autre.
      return { place, cost: place.y + 0.03 * Math.max(0, side.dot(coming)) + 0.005 * Math.abs(turn) };
    });
    places.sort((one, other) => one.cost - other.cost);
    return places[0]?.place ?? at.clone();
  }

  /** La pièce qui prend part aussitôt, et l'autre lui laisse la place à temps. */
  private capture(square: Square, from: Square, to: Square): void {
    const standing = new Map(this.standing);
    const taken = pick(standing, square);
    const taker = pick(standing, from);
    expectFree(standing, to);
    this.standing = standing;

    const carry = this.carryTo(to, taker);
    const out = this.wayOut(taken);
    const exit = planExit(
      taken.position.clone(),
      out.to,
      this.topUnder(taken.piece),
      this.formOf(taken.piece.type),
      { ...this.formOf(taker.piece.type), carry },
    );
    this.carry(taken, exit.carry, out.land, exit.delay);
  }

  /** Où se pose une pièce qui sort de l'échiquier, et ce qui la range alors. */
  private wayOut(mesh: PieceMesh): { to: Vector3; land: () => void } {
    const { color } = mesh.piece;
    const row = this.rows[color];
    const place = freePlace(row);
    const land = () => {
      row[place] = mesh;
      this.aside.add(mesh);
    };
    return { to: asidePlace(color, place), land };
  }

  private carryTo(
    square: Square,
    mesh: PieceMesh,
    { scaleFrom = 1, way }: Partial<Pick<Carry, 'scaleFrom' | 'way'>> = {},
  ): Carry {
    const carry = { ...this.planTo(squareCenter(square), mesh, way), scaleFrom };
    this.carry(mesh, carry, () => this.standing.set(square, mesh));
    return carry;
  }

  private planTo(to: Vector3, mesh: PieceMesh, way?: Path): Carry {
    return planCarry(mesh.position.clone(), to, this.topUnder(mesh.piece), 0, this.hand, way);
  }

  /**
   * Le chemin d'une tour qui finit un roque : elle contourne son roi, au lieu de passer
   * haut par-dessus. Aucune autre pièce ne se pose juste derrière un roi qu'elle croise.
   */
  private castlingWay({ piece, position }: PieceMesh, to: Vector3): Path | undefined {
    const { radius } = this.formOf('k');
    const last = to.clone().add(position.clone().sub(to).setLength(BOARD.squareSide));
    const king = [...this.standing.values()].find(
      (mesh) => mesh.piece.type === 'k' && meets(mesh.position.distanceTo(last), radius),
    );
    return king && wayBehind(king.position, position, to, radius + this.formOf(piece.type).radius + GAP);
  }

  private carry(mesh: PieceMesh, carry: Carry, land: () => void, delay = 0): void {
    const carrying = { mesh, carry, land, step: -delay, steps: carrySteps(carry) };
    pose(carrying);
    this.carrying.push(carrying);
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
      const fromMiddle = Math.max(Math.abs(x), Math.abs(z));
      let top = meets(fromMiddle, BOARD_SIDE / 2 + radius) ? BOARD.thickness : 0;
      for (const { piece, position } of others) {
        const other = this.formOf(piece.type);
        const apart = Math.hypot(x - position.x, z - position.z);
        if (meets(apart, radius + other.radius)) top = Math.max(top, position.y + other.height);
      }
      return top;
    };
  }

  private create(piece: Piece): PieceMesh {
    return new PieceMesh(piece, this.formOf(piece.type).geometry, this.materials[piece.color]);
  }

  private formOf(type: PieceSymbol): Form {
    const known = this.forms.get(type);
    if (known) return known;
    const geometry = createPieceGeometry(type);
    const form = { geometry, ...extentOf(geometry) };
    this.forms.set(type, form);
    return form;
  }
}

function pick(standing: Map<Square, PieceMesh>, square: Square): PieceMesh {
  const mesh = standing.get(square);
  if (!mesh) throw new Error(`geste impossible : aucune pièce en ${square}`);
  standing.delete(square);
  return mesh;
}

function expectFree(standing: Map<Square, PieceMesh>, square: Square): void {
  if (standing.has(square)) throw new Error(`geste impossible : ${square} est occupée`);
}

/** Vrai si deux choses se touchent, vues de dessus : trop près pour la place qu'elles prennent. */
function meets(distance: number, reach: number): boolean {
  return distance < reach;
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
export function createPieces(position: Position, aside?: Aside): PieceSet {
  const pieces = new PieceSet();
  pieces.show(position, aside);
  return pieces;
}
