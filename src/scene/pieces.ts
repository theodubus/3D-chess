import type { Color, Piece, PieceSymbol, Square } from 'chess.js';
import { type BufferGeometry, Group, Mesh, MeshStandardMaterial, Path, Vector2, Vector3 } from 'three';
import { type Aside, type Row, emptyAside, freePlace, takeBack } from '../game/aside';
import type { Gesture } from '../game/gestures';
import type { Position } from '../game/position';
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
import { type Profile, depthIn, profileOf } from './profile';
import { type Search, finish } from './search';
import type { Hand } from './settings';
import { TABLE } from './table';

// La place que prend un doigt entre la tour qui roque et son roi : elle passe alors un peu au-delà
// du bord de l'échiquier, dans la main. Derrière lui, où un doigt est entre les deux, elle s'écarte
// encore plus, de cette part.
const FINGER = 0.018;
const BULGE = 1.25;
// Plus loin de son axe qu'aucune pièce ne s'étend.
const WIDEST = 0.028;
// À une main, la pièce prise ne bouge que si l'autre en est à cette distance, en mètres, où les doigts
// l'atteignent, et vite.
const NEAR = 0.08;
const QUICK = 0.08;
// Jusqu'où elle s'écarte, en plus de la place des deux pièces, et de quel côté, en radians depuis les
// derniers doigts.
const ROOMS = [2 * GAP, 0.018, 0.03];
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.8, -1.8, 2.4, -2.4, 2.8, -2.8, Math.PI];
// De combien en combien de pas on regarde si les deux se touchent.
const EVERY = 4;
// Elle arrive aussi moins vite que sur une case vide : les doigts ont deux pièces à placer.
const CAREFUL = 0.55;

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

// Où se posent les pièces sorties de l'échiquier : en files le long de son bord, serrées sans se toucher.
// Les blanches laissent le milieu à la pendule, et la place d'une main entre elle et la première.
const ASIDE = { fromBoard: 0.035, spacing: 0.048 };
const FILES: Record<Color, { fromMiddle: number; perFile: number }> = {
  w: { fromMiddle: 0.09, perFile: 5 },
  b: { fromMiddle: 0.03, perFile: 6 },
};

/** Une chose posée sur la table, au-dessus de laquelle les pièces passent. */
export interface Obstacle {
  /** Jusqu'où elle monte sous une pièce de ce rayon, à cet endroit : 0 si elle n'y touche pas. */
  topUnder(at: Vector3, radius: number): number;
  /** De combien un point y est enfoncé, en mètres, si on la grossit de `margin` ; 0 s'il est dehors. */
  depthAt(at: Vector3, margin: number): number;
}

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

/** Comment s'écarte une pièce prise : son trajet, le pas où elle part, et ce qu'elle touche encore, en mètres. */
export interface Sidestep {
  carry: Carry;
  delay: number;
  left: number;
}

/** De combien une pièce prise, posée là à ce pas, entre dans la main qui porte l'autre. */
export type Pushing = (step: number, taken: PieceMesh, at: Vector3) => number;

/** Un instant du trajet d'une pièce : combien de pas après son départ, où elle est, et si elle est arrivée. */
export interface Moment {
  after: number;
  at: Vector3;
  last: boolean;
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
  obstacle: Obstacle | undefined;
  private rows: Record<Color, Row<PieceMesh>> = { w: [], b: [] };
  private readonly forms = new Map<PieceSymbol, Form>();
  private readonly profiles = new Map<PieceSymbol, Profile>();
  private readonly materials = {
    w: new MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.45 }),
    b: new MeshStandardMaterial({ color: 0x3a2c26, roughness: 0.4 }),
  };
  private standing = new Map<Square, PieceMesh>();
  /** Les pièces en l'air ; d'une prise, celle qui prend, puis l'autre. */
  private carrying: Carrying[] = [];
  /** Comment peut s'écarter la pièce que prend une seule main, au mieux d'abord. */
  private escapes: Carry[] = [];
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
        const way = this.castlingWay(mesh, squareCenter(gesture.to), byHand ? FINGER : GAP);
        this.carryTo(gesture.to, mesh, { way: way && byHand ? bulged(way, mesh.position.z) : way });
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

  /** Par où passe cette pièce en l'air, de son départ à son arrivée, en tant d'endroits. */
  routeOf(mesh: PieceMesh, places: number): Vector3[] {
    const carry = this.carrying.find((carrying) => carrying.mesh === mesh)?.carry;
    if (!carry) return [mesh.position.clone()];
    return Array.from({ length: places }, (_, place) => carryPose(carry, place / (places - 1)).position);
  }

  /** Où est cette pièce en l'air tant de pas après son départ, et si elle est alors arrivée. */
  momentOf(mesh: PieceMesh, after: number): Moment {
    const led = this.carrying.find((carrying) => carrying.mesh === mesh);
    if (!led) return { after, at: mesh.position.clone(), last: true };
    return { after, at: carryPose(led.carry, Math.min(1, after / led.steps)).position, last: after >= led.steps };
  }

  /** Tant d'instants du trajet de cette pièce en l'air, du départ à l'arrivée. */
  momentsOf(mesh: PieceMesh, places: number): Moment[] {
    const led = this.carrying.find((carrying) => carrying.mesh === mesh);
    return Array.from({ length: places }, (_, place) => this.momentOf(mesh, (place / (places - 1)) * (led?.steps ?? 0)));
  }

  /**
   * Ce qui arrête une main, à cet instant : la table, l'échiquier, la pendule et toutes les pièces,
   * sauf `but`, chaque chose posée grossie de `margin`. Rend de combien un point y est enfoncé, en
   * mètres ; 0 s'il est dans l'air.
   */
  solids(margin = 0, but: readonly PieceMesh[] = []): (at: Vector3) => number {
    const { obstacle } = this;
    // Chaque pièce est rangée dans les cases de la table qu'elle touche peut-être : un point n'a
    // que sa case à regarder.
    const near = new Map<number, ((at: Vector3) => number)[]>();
    for (const mesh of [...this.standing.values(), ...Object.values(this.rows).flat(), ...this.inAir]) {
      if (!mesh || but.includes(mesh)) continue;
      const { x, z } = mesh.position;
      const solid = this.solid(mesh, mesh.position, margin);
      const cells = [-WIDEST, WIDEST].flatMap((dx) => [-WIDEST, WIDEST].map((dz) => cellOf(x + dx, z + dz)));
      for (const cell of new Set(cells)) near.set(cell, [...(near.get(cell) ?? []), solid]);
    }
    return (at) => {
      const { x, y, z } = at;
      let depth = 0;
      const within = Math.min(TABLE.width / 2 - Math.abs(x), TABLE.depth / 2 - Math.abs(z));
      if (y <= 0) return y > -TABLE.topThickness ? Math.max(0, Math.min(within, -y)) : 0;
      if (y <= BOARD.thickness) {
        const onBoard = BOARD_SIDE / 2 - Math.max(Math.abs(x), Math.abs(z));
        depth = Math.max(0, Math.min(onBoard, BOARD.thickness - y));
      }
      if (obstacle) depth = Math.max(depth, obstacle.depthAt(at, margin));
      for (const solid of near.get(cellOf(x, z)) ?? []) depth = Math.max(depth, solid(at));
      return depth;
    };
  }

  /**
   * La même mesure pour une seule pièce, son pied posé là : une pièce que la main frôle se rapetisse
   * plutôt, d'une marge négative.
   */
  solid({ piece, rotation, scale }: PieceMesh, { x, y, z }: Vector3, margin: number): (at: Vector3) => number {
    const profile = this.profileFor(piece.type);
    // Une pièce qui apparaît n'est pas encore là, puis grandit dans la main.
    const size = scale.x;
    if (size === 0) return () => 0;
    const [cos, sin] = [Math.cos(rotation.y) / size, Math.sin(rotation.y) / size];
    const [foot, right, front] = [y, x, z];
    return (at) => {
      // Vu de la pièce, qui est tournée vers sa droite.
      const [dx, dz] = [at.x - right, at.z - front];
      return size * depthIn(profile, cos * dx - sin * dz, (at.y - foot) / size, sin * dx + cos * dz, margin);
    };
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
   * Une prise d'une seule main : elle mène la pièce qui prend, écarte l'autre du bout des doigts, et
   * repart avec elle vers la table.
   */
  private captureByHand(square: Square, from: Square, to: Square): void {
    const taker = pick(this.standing, from);
    const taken = square === to ? pick(this.standing, square) : undefined;
    expectFree(this.standing, to);
    let moving = taken ? 2 : 1;
    const settle = () => {
      moving -= 1;
      if (moving > 0) return;
      // En passant, la pièce prise ne gênait pas : elle attendait sur sa case.
      const last = taken ?? pick(this.standing, square);
      const out = this.wayOut(last);
      this.carry(last, this.planTo(out.to, last), out.land);
    };
    const hand = { ...this.hand, travel: CAREFUL * this.hand.travel };
    this.carry(taker, { ...this.planTo(squareCenter(to), taker), hand }, () => {
      this.standing.set(to, taker);
      settle();
    });
    if (!taken) return;
    this.escapes = this.escapesFor(taken, taker, square);
    this.carry(taken, this.escapes[0] as Carry, settle);
    this.stepAside(this.sidestep());
  }

  /** Vrai si une même main mène deux pièces, dont l'une doit s'écarter. */
  get pushing(): boolean {
    return this.carrying.length === 2;
  }

  /**
   * Comment la pièce prise s'écarte de celle qui arrive, tout contre et au plus bas, au dernier moment.
   * `touched` dit de combien elle entre dans la main qui porte l'autre, à ce pas, si elle est là : elle
   * s'en écarte aussi, et sinon le plan dit ce qu'il en reste.
   */
  sidestep(touched?: Pushing): Sidestep {
    return finish(this.seekSidestep(touched));
  }

  /** La même chose, un pas à la fois. */
  *seekSidestep(touched: Pushing = () => 0): Search<Sidestep> {
    const [taker, taken] = this.carrying;
    if (!taker || !taken) throw new Error('aucune prise en cours');
    const reach = this.formOf(taken.mesh.piece.type).radius + this.formOf(taker.mesh.piece.type).radius;
    const home = taken.carry.from;
    const steps = Array.from({ length: Math.floor(taker.steps / EVERY) }, (_, index) => EVERY * index).concat(taker.steps);
    const arriving = new Map(steps.map((step) => [step, carryPose(taker.carry, step / taker.steps).position]));
    /** De combien elle toucherait l'autre pièce ou la main, posée là à ce pas. */
    const through = (step: number, at: Vector3) => {
      const other = arriving.get(step) ?? taker.carry.to;
      const beside = reach + GAP - Math.hypot(other.x - at.x, other.z - at.z);
      const above = other.y - at.y - this.formOf(taken.mesh.piece.type).height;
      return Math.max(0, Math.min(beside, GAP - above), touched(step, taken.mesh, at));
    };
    const near = steps.filter((step) => (arriving.get(step) ?? home).distanceTo(taker.carry.to) < NEAR);
    // Au plus tard, elle part juste avant que l'autre l'atteigne.
    const departures: number[] = [];
    for (const step of near) {
      yield;
      if (through(step, home) > 0) break;
      departures.unshift(step);
    }
    if (departures.length === near.length) departures.shift();
    let best: Sidestep = { carry: taken.carry, delay: near[0] ?? 0, left: Infinity };
    for (const carry of this.escapes) {
      const length = carrySteps(carry);
      for (const delay of departures) {
        let left = 0;
        for (const step of near) {
          if (step <= delay) continue;
          yield;
          left += through(step, carryPose(carry, Math.min(1, (step - delay) / length)).position);
          if (left >= best.left) break;
        }
        if (left < best.left) best = { carry, delay, left };
        if (left === 0) return best;
      }
    }
    return best;
  }

  /** Suit ce plan : la pièce prise s'écartera ainsi. */
  stepAside({ carry, delay }: Sidestep): void {
    const [, taken] = this.carrying;
    if (taken) Object.assign(taken, { carry, step: -delay, steps: carrySteps(carry) });
  }

  /**
   * Les façons dont la pièce prise peut s'écarter pendant que la main pose l'autre, de la meilleure à la
   * moins bonne : tout contre, du côté des derniers doigts, au plus bas, et pas là d'où l'autre arrive.
   */
  private escapesFor(taken: PieceMesh, taker: PieceMesh, square: Square): Carry[] {
    const at = squareCenter(square);
    const top = this.topUnder(taken.piece);
    const reach = this.formOf(taken.piece.type).radius + this.formOf(taker.piece.type).radius;
    const coming = taker.position.clone().sub(at).setY(0).normalize();
    // Les derniers doigts sont à la droite de qui prend.
    const right = taker.piece.color === 'w' ? 1 : -1;
    const above = this.hand.clearance / 1000;
    const hand = { ...this.hand, handling: QUICK };
    const escapes = ROOMS.flatMap((room) =>
      TURNS.map((turn) => {
        const side = new Vector3(right * Math.cos(turn), 0, right * Math.sin(turn));
        const to = at.clone().addScaledVector(side, reach + room);
        to.y = top(to) + above;
        // Le trajet est court : quelques endroits disent s'il doit passer par-dessus une voisine.
        const lift = Math.max(0, ...[0.25, 0.5, 0.75].map((share) => {
          const between = at.clone().lerp(to, share);
          return top(between) + above - between.y;
        }));
        // Un centimètre plus haut vaut mieux que barrer la route de l'autre.
        const cost = to.y + lift + room + 0.03 * Math.max(0, side.dot(coming)) + 0.005 * Math.abs(turn);
        return { carry: { from: at, to, lift, scaleFrom: 1, hand }, cost };
      }),
    );
    return escapes.sort((one, other) => one.cost - other.cost).map(({ carry }) => carry);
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
  private castlingWay({ piece, position }: PieceMesh, to: Vector3, room: number): Path | undefined {
    const { radius } = this.formOf('k');
    const last = to.clone().add(position.clone().sub(to).setLength(BOARD.squareSide));
    const king = [...this.standing.values()].find(
      (mesh) => mesh.piece.type === 'k' && meets(mesh.position.distanceTo(last), radius),
    );
    return king && wayBehind(king.position, position, to, radius + this.formOf(piece.type).radius + room);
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
    return (at) => {
      const { x, z } = at;
      const fromMiddle = Math.max(Math.abs(x), Math.abs(z));
      let top = meets(fromMiddle, BOARD_SIDE / 2 + radius) ? BOARD.thickness : 0;
      top = Math.max(top, this.obstacle?.topUnder(at, radius) ?? 0);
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

  /** Le contour d'un type de pièce, que seule une main demande : il ne se lit qu'alors. */
  private profileFor(type: PieceSymbol): Profile {
    const profile = this.profiles.get(type) ?? profileOf(this.formOf(type).geometry);
    this.profiles.set(type, profile);
    return profile;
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

/** La case d'une grille de six centimètres où tombe ce point de la table. */
function cellOf(x: number, z: number): number {
  return 100 * Math.floor(x / 0.06) + Math.floor(z / 0.06);
}

/** Vrai si deux choses se touchent, vues de dessus : trop près pour la place qu'elles prennent. */
function meets(distance: number, reach: number): boolean {
  return distance < reach;
}

/** Le même chemin, qui s'écarte un peu plus de la rangée d'où il part, et y revient. */
function bulged(way: Path, rank: number): Path {
  const points = way.getSpacedPoints(60).map(({ x, y: z }) => new Vector2(x, rank + BULGE * (z - rank)));
  return new Path().setFromPoints(points);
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
  const { fromMiddle, perFile } = FILES[color];
  const x = BOARD_SIDE / 2 + ASIDE.fromBoard + Math.floor(place / perFile) * ASIDE.spacing;
  const z = fromMiddle + (place % perFile) * ASIDE.spacing;
  return new Vector3(side * x, 0, side * z);
}

/** Les pièces d'une position, chacune sur sa case, dans le repère de l'échiquier. */
export function createPieces(position: Position, aside?: Aside): PieceSet {
  const pieces = new PieceSet();
  pieces.show(position, aside);
  return pieces;
}
