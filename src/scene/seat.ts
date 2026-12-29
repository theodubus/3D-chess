import type { Color } from 'chess.js';
import { MathUtils, Vector3 } from 'three';
import { STEP_SECONDS } from '../game/steps';
import { BOARD } from './board';
import type { HandPosture, Side } from './arm';
import type { Body, Posture } from './body';
import { EASY, type Grasp, HOLDS, between, chooseGrasp, handAt, touch, turned } from './grasp';
import type { PieceMesh, PieceSet } from './pieces';
import { TABLE } from './table';

/** Le milieu de l'échiquier, que regarde qui n'a rien d'autre à suivre. */
export const MIDDLE = new Vector3(0, TABLE.height + BOARD.thickness, 0);

const LAID = { turn: turned(0, 0.08), flat: 1, open: 0.3, held: 0.008 };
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
/** Où se retire une main quand l'autre joueur vient prendre une pièce juste devant elle. */
export const RETREAT: Record<Side, HandPosture> = {
  right: { ...REST.right, grip: REST.right.grip.clone().setZ(0.4) },
  left: { ...REST.left, grip: REST.left.grip.clone().setZ(0.4) },
};
// De combien le dos se penche au repos, en degrés, et à partir d'où il passe au-dessus de l'autre main.
const LEAN = { rest: 10, far: 27 };
// Plus près d'une main, en mètres, celle qui joue passerait à travers ; en face, elle arrive par devant.
const CROWDED = { own: 0.15, rival: 0.23 };

// Le temps d'aller chercher une pièce et de revenir : un départ, puis tant par mètre.
const TRIP = { least: 0.28, perMetre: 0.8 };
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
  private readonly trips: Partial<Record<Side, Trip>> = {};
  private readonly turn: 1 | -1;

  constructor(
    readonly color: Color,
    readonly body: Body,
    private readonly pieces: PieceSet,
  ) {
    this.turn = color === 'w' ? 1 : -1;
  }

  /** Un point de la scène, vu de cette place ; l'inverse est le même calcul. */
  see(at: Vector3, seen = new Vector3()): Vector3 {
    return seen.set(this.turn * at.x, at.y, this.turn * at.z);
  }

  /** Se remet d'un coup au repos. */
  settle(): void {
    this.posture = resting();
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
    this.put(side, there ? trip.to : along(trip, trip.step / trip.steps));
    if (there) this.trips[side] = undefined;
    return there;
  }

  /** Lance la main vers la pièce, et rend comment elle la tiendra jusqu'au bout de son trajet. */
  seek(side: Side, mesh: PieceMesh, left?: PieceMesh): Grasp {
    const grasp = this.graspFor(side, mesh);
    this.goTo(side, this.handOn(side, mesh, mesh.position, grasp), left);
    return grasp;
  }

  /** Tient la pièce ainsi, là où elle est. */
  hold(side: Side, mesh: PieceMesh, grasp: Grasp): void {
    this.put(side, this.handOn(side, mesh, mesh.position, grasp));
  }

  /** Ramène la main au repos ; `left` est la pièce qu'elle vient de poser. */
  goHome(side: Side, left?: PieceMesh): void {
    if (this.bound(side) !== REST[side]) this.goTo(side, REST[side], left);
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
      const { grip } = REST[side];
      const crowded = route.some(({ x, z }) => Math.hypot(x - grip.x, z - grip.z) < CROWDED.rival);
      if (crowded && this.bound(side) === REST[side]) this.goTo(side, RETREAT[side]);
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
      seat?.body.pose({ ...seat.posture, right: seat.bound('right'), left: seat.bound('left') });
    }
  }

  private put(side: Side, hand: HandPosture): void {
    this.posture = { ...this.posture, [side]: hand };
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
    // Les deux bouts d'abord, les doigts ouverts : c'est là, entre d'autres pièces, qu'une prise se
    // refuse le plus.
    const [from, ...way] = this.pieces.routeOf(mesh, 13);
    const to = way.pop();
    const ends = [from, to].filter((at) => at !== undefined);
    const hands = [
      ...ends.map((at) => (grasp: Grasp) => this.handOn(side, mesh, at, grasp, 1)),
      ...way.map((at) => (grasp: Grasp) => this.handOn(side, mesh, at, grasp)),
    ];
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

function resting(): Posture {
  return { ...REST, lean: LEAN.rest, gaze: MIDDLE.clone(), breath: 0 };
}

