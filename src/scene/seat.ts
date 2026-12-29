import type { Color } from 'chess.js';
import { MathUtils, Vector3 } from 'three';
import { STEP_SECONDS } from '../game/steps';
import type { HandPosture, Side } from './arm';
import { type Body, CHIN, type Posture } from './body';
import { EASY, type Grasp, HOLDS, between, chooseGrasp, handAt, touch, turned } from './grasp';
import { Habits, MIDDLE, type Place } from './habits';
import type { PieceMesh, PieceSet } from './pieces';
import { TABLE } from './table';

const LAID = { turn: turned(0, 0.08), flat: 1, fist: 0, open: 0.3, held: 0.008, chin: 0 };
/** Où attendent les mains : les avant-bras au bord de la table, devant l'échiquier. */
export const REST: Record<Side, HandPosture> = {
  right: { ...LAID, grip: new Vector3(0.085, 0.752, 0.352), turn: turned(1.3, 0.08), elbow: -0.65 },
  left: { ...LAID, grip: new Vector3(-0.085, 0.752, 0.358), turn: turned(-1.25, 0.08), elbow: -0.7 },
};
/** Où une main s'appuie quand le corps se penche au-dessus de la table, ou qu'elle gêne l'autre. */
export const SUPPORT: Record<Side, HandPosture> = {
  right: { ...REST.right, grip: new Vector3(0.17, 0.752, 0.335), turn: turned(1, 0.08), elbow: -0.3 },
  left: { ...LAID, grip: new Vector3(-0.335, 0.752, 0.29), elbow: -0.1 },
};
/** Le menton posé sur le dos de la main gauche, le coude au bord de la table. */
export const CHIN_REST: HandPosture = {
  ...LAID,
  // Le poignet, un peu à gauche et au-dessous du menton, puis le point sous la main.
  grip: new Vector3(-0.085, -0.01, 0.02).add(CHIN).add(new Vector3(0.03, -0.042, -0.12).applyQuaternion(turned(-1.25, 0.1))),
  turn: turned(-1.25, 0.1),
  flat: 0,
  fist: 1,
  elbow: -1.4,
  chin: 1,
};
/** La main gauche posée à côté de l'échiquier, l'avant-bras sur la table. */
export const SIDE_REST: HandPosture = { ...LAID, grip: new Vector3(-0.31, 0.752, 0.29), turn: turned(-0.3, 0.08), elbow: -0.75 };
/** Où va la main gauche, selon l'habitude du moment. */
const PLACES: Record<Place, HandPosture> = { edge: REST.left, side: SIDE_REST, chin: CHIN_REST };
/** Où se retire une main quand l'autre joueur vient prendre une pièce juste devant elle. */
export const RETREAT: Record<Side, HandPosture> = {
  right: { ...REST.right, grip: REST.right.grip.clone().setZ(0.4) },
  left: { ...REST.left, grip: REST.left.grip.clone().setZ(0.4) },
};
// De combien le dos se penche au repos, puis sur sa main, en degrés, et à partir d'où il passe au-dessus
// de l'autre main.
const LEAN = { rest: 10, chin: 18, far: 27 };
// Plus près d'une main, en mètres, celle qui joue passerait à travers ; en face, elle arrive par devant.
const CROWDED = { own: 0.15, rival: 0.23 };

// Le temps d'aller chercher une pièce et de revenir : un départ, puis tant par mètre.
const TRIP = { least: 0.28, perMetre: 0.8 };
// La part du chemin du menton à la table après laquelle l'autre main peut partir.
const DOWN = 0.75;
// De combien la main passe au-dessus de la ligne droite, en mètres : au plus bas qui ne touche rien.
const HIGH = { least: 0.01, most: 0.2, by: 0.015 };
// Les parts d'un trajet où l'on regarde s'il touche quelque chose.
const WATCHED = Array.from({ length: 22 }, (_, index) => (index + 1) / 23);
// Jusqu'à cette part, la main frôle encore la pièce qu'elle vient de poser.
const LEAVING = 0.16;
/** L'air que laisse la main autour d'elle quand elle choisit son chemin, en mètres. */
const MARGIN = 0.003;

/** Une main qui va d'une posture à une autre, en tant de pas. */
interface Trip {
  from: HandPosture;
  to: HandPosture;
  /** De combien elle passe au-dessus de la ligne droite. */
  high: number;
  /** Le pas où elle en est ; négatif tant qu'elle attend de partir. */
  step: number;
  steps: number;
}

/** L'autre main. */
export function otherSide(side: Side): Side {
  return side === 'right' ? 'left' : 'right';
}

/** Par où se tient cette pièce quand son pied est là, dans le repère de la scène. */
export function gripOf({ piece }: PieceMesh, { x, y, z }: Vector3): Vector3 {
  return new Vector3(x, TABLE.height + y + HOLDS[piece.type].height, z);
}

/** Où en est la main à cette part du trajet : elle monte d'abord, avance, puis descend. */
function along({ from, to, high }: Pick<Trip, 'from' | 'to' | 'high'>, share: number): HandPosture {
  const hand = between(from, to, MathUtils.smootherstep(share, 0.08, 0.92));
  const up = MathUtils.smoothstep(share, 0, 0.45) * (1 - MathUtils.smoothstep(share, 0.55, 1));
  hand.grip.y += high * up;
  // Les doigts s'écartent en partant, et se ferment à la fin.
  const opened = MathUtils.lerp(from.open, 1, MathUtils.smoothstep(share, 0, 0.12));
  hand.open = MathUtils.lerp(opened, to.open, MathUtils.smoothstep(share, 0.8, 1));
  return hand;
}

/** Quelqu'un à sa place : son corps, ce qu'il fait, et où vont ses mains. */
export class Seat {
  posture: Posture = resting();
  /** Qui est assis en face, s'il y a quelqu'un. */
  rival: Seat | undefined;
  habits: Habits;
  private readonly trips: Partial<Record<Side, Trip>> = {};
  private readonly turn: 1 | -1;

  constructor(
    readonly color: Color,
    readonly body: Body,
    private readonly pieces: PieceSet,
  ) {
    this.turn = color === 'w' ? 1 : -1;
    this.habits = new Habits(this.turn);
  }

  /** Un point de la scène, vu de cette place ; l'inverse est le même calcul. */
  see(at: Vector3, seen = new Vector3()): Vector3 {
    return seen.set(this.turn * at.x, at.y, this.turn * at.z);
  }

  /** Se remet d'un coup au repos. */
  settle(): void {
    this.posture = resting();
    this.habits = new Habits(this.turn);
    this.trips.right = undefined;
    this.trips.left = undefined;
  }

  /** Vrai tant qu'une de ses mains va quelque part. */
  get moving(): boolean {
    return this.trips.right !== undefined || this.trips.left !== undefined;
  }

  /** Avance une main d'un pas vers où elle va ; vrai quand elle y est. */
  follow(side: Side): boolean {
    const trip = this.trips[side];
    if (!trip) return true;
    trip.step += 1;
    const there = trip.step === trip.steps;
    this.put(side, there ? trip.to : along(trip, Math.max(0, trip.step / trip.steps)));
    if (there) this.trips[side] = undefined;
    return there;
  }

  /**
   * Lance la main vers la pièce, et rend comment elle la tiendra jusqu'au bout de son trajet. Si
   * l'autre main quitte le menton, celle-ci attend qu'elle soit presque à la table.
   */
  seek(side: Side, mesh: PieceMesh, left?: PieceMesh): Grasp {
    const grasp = this.graspFor(side, mesh);
    this.goTo(side, this.handOn(side, mesh, mesh.position, grasp), left);
    const other = this.trips[otherSide(side)];
    const trip = this.trips[side];
    if (trip && other?.from.chin) trip.step = Math.round(DOWN * other.steps) * -1;
    return grasp;
  }

  /** Tient la pièce ainsi, là où elle est. */
  hold(side: Side, mesh: PieceMesh, grasp: Grasp): void {
    this.put(side, this.handOn(side, mesh, mesh.position, grasp));
  }

  /** Ramène la main au repos ; `left` est la pièce qu'elle vient de poser. */
  goHome(side: Side, left?: PieceMesh): void {
    const home = side === 'left' ? PLACES[this.habits.place] : REST.right;
    if (this.bound(side) !== home) this.goTo(side, home, left);
  }

  /**
   * Écarte l'autre main, qui s'appuie sur la table, si le dos doit se pencher loin au-dessus d'elle
   * pour mener cette pièce, ou si la pièce passe trop près.
   */
  makeRoom(side: Side, mesh: PieceMesh): void {
    const other = otherSide(side);
    if (this.bound(other) === SUPPORT[other]) return;
    const { grip } = this.posture[other];
    const crowded = this.pieces.routeOf(mesh, 5).some((at) => {
      const hand = this.handOn(side, mesh, at, EASY);
      return (
        Math.hypot(hand.grip.x - grip.x, hand.grip.z - grip.z) < CROWDED.own ||
        this.body.leanOf({ ...this.posture, [side]: hand }) > LEAN.far
      );
    });
    if (crowded) this.goTo(other, SUPPORT[other]);
  }

  /** Retire les mains devant lesquelles passe cette pièce, que mène l'autre joueur. */
  makeWay(mesh: PieceMesh): void {
    const route = this.pieces.routeOf(mesh, 5).map((at) => this.see(at));
    for (const side of ['right', 'left'] as const) {
      const { grip } = this.bound(side);
      const crowded = route.some(({ x, z }) => Math.hypot(x - grip.x, z - grip.z) < CROWDED.rival);
      if (crowded && this.bound(side) !== RETREAT[side]) this.goTo(side, RETREAT[side]);
    }
  }

  /** La posture que la main a prise, ou qu'elle va prendre. */
  private bound(side: Side): HandPosture {
    return this.trips[side]?.to ?? this.posture[side];
  }

  /**
   * Met les deux corps dans la posture que leurs mains ont prise ou vont prendre. Un essai ne bouge
   * ensuite qu'un bras : il évite les trois autres là où ils seront, quelle que soit l'image dessinée.
   */
  private freeze(): void {
    for (const seat of [this, this.rival]) {
      seat?.body.pose(leaning({ ...seat.posture, right: seat.bound('right'), left: seat.bound('left') }));
    }
  }

  private put(side: Side, hand: HandPosture): void {
    this.posture = leaning({ ...this.posture, [side]: hand });
  }

  /** La main sur cette pièce, son pied posé là, dans le repère de la scène. */
  private handOn(side: Side, mesh: PieceMesh, at: Vector3, grasp: Grasp, open = 0): HandPosture {
    return handAt(side, this.see(gripOf(mesh, at)), grasp, HOLDS[mesh.piece.type].radius, open);
  }

  /** Ce que cette main ne doit pas traverser : ce qui est sur la table, sauf `but`, et les autres mains. */
  private depthFor(side: Side, but: readonly PieceMesh[]): (at: Vector3) => number {
    const solids = this.pieces.solids(but, MARGIN);
    const seen = new Vector3();
    const other = otherSide(side);
    const { rival } = this;
    return (at) => {
      // L'autre joueur est en face : son repère est l'opposé de celui-ci.
      seen.set(-at.x, at.y, -at.z);
      const facing = rival ? Math.max(rival.body.depthAt('right', seen), rival.body.depthAt('left', seen)) : 0;
      this.see(at, seen).y -= TABLE.height;
      return Math.max(solids(seen), this.body.depthAt(other, at), facing);
    };
  }

  /** La prise qui passe le mieux de bout en bout du trajet de cette pièce. */
  private graspFor(side: Side, mesh: PieceMesh): Grasp {
    // Les deux bouts d'abord, les doigts ouverts, puis le milieu : c'est là, entre d'autres pièces ou
    // près d'un roi qui roque, qu'une prise se refuse le plus.
    const route = this.pieces.routeOf(mesh, 13);
    const places = [0, 12, 6, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11];
    const hands = places.flatMap((place) => {
      const at = route[place];
      return at ? [(grasp: Grasp) => this.handOn(side, mesh, at, grasp, place % 12 === 0 ? 1 : 0)] : [];
    });
    this.freeze();
    return chooseGrasp(this.body, this.posture, side, hands, this.depthFor(side, this.pieces.inAir));
  }

  /** Lance la main vers cette posture, au plus bas qui ne touche rien. */
  private goTo(side: Side, to: HandPosture, left?: PieceMesh): void {
    const from = this.posture[side];
    const { inAir } = this.pieces;
    const leaving = this.depthFor(side, left ? [...inAir, left] : inAir);
    const gone = this.depthFor(side, inAir);
    let { least: high } = HIGH;
    this.freeze();
    for (const share of WATCHED) {
      const touched = (height: number) => {
        const hand = along({ from, to, high: height }, share);
        return touch(this.body, { ...this.posture, [side]: hand }, side, share < LEAVING ? leaving : gone);
      };
      let sum = touched(high);
      // Monter ne sert à rien si le plus haut touche presque autant : c'est la posture qui touche.
      if (sum === 0 || touched(HIGH.most) > sum / 2) continue;
      while (sum > 0 && high < HIGH.most) {
        high += HIGH.by;
        sum = touched(high);
      }
    }
    const seconds = TRIP.least + TRIP.perMetre * (from.grip.distanceTo(to.grip) + high);
    this.trips[side] = { from, to, high, step: 0, steps: Math.ceil(seconds / STEP_SECONDS) };
  }
}

/** Le dos se penche autant que le menton s'appuie sur la main. */
function leaning(posture: Posture): Posture {
  return { ...posture, lean: MathUtils.lerp(LEAN.rest, LEAN.chin, posture.left.chin) };
}

function resting(): Posture {
  return { ...REST, lean: LEAN.rest, gaze: MIDDLE.clone(), breath: 0 };
}

