import type { Color } from 'chess.js';
import { MathUtils, type Quaternion, Vector3 } from 'three';
import { type Cover, type HandPosture, type Side, depthUnder, wristOf } from './arm';
import { type Body, CHIN, type Comfort, MOST_LEAN, type Posture } from './body';
import {
  type Around,
  type Barrier,
  type Depth,
  EASY,
  type Grasp,
  HOLDS,
  between,
  deepest,
  handAt,
  touch,
  touchOf,
  turned,
} from './grasp';
import { type Hold, type Place as Along, seekHold, steady, turnedBy } from './hold';
import { Habits, MIDDLE, type Place } from './habits';
import type { Moment, PieceMesh, PieceSet, Pushing } from './pieces';
import type { Sidestep } from './push';
import { TABLE } from './table';
import type { Search } from './search';
import { type Touched, type Trip, checkTrip, handOf, seekTrip, stepsOf } from './trip';

const SIDES = ['right', 'left'] as const;

const LAID = { flat: 1, fist: 0, open: 0.3, held: 0.008, behind: 0, chin: 0, lean: 0 };
/**
 * Comment se tourne une main posée, de tant vers la gauche. Elle penche un peu vers le petit doigt : le coussinet du pouce,
 * qui la porte, descend plus bas que l'autre bord de la paume.
 */
function laidTurn(side: Side, yaw: number): Quaternion {
  return turned(yaw, 0, side === 'right' ? -0.06 : 0.06);
}
/** Où attendent les mains : les avant-bras au bord de la table, devant l'échiquier. */
export const REST: Record<Side, HandPosture> = {
  right: { ...LAID, grip: new Vector3(0.085, 0.7532, 0.352), turn: laidTurn('right', 1.3), elbow: -0.65 },
  left: { ...LAID, grip: new Vector3(-0.085, 0.7532, 0.358), turn: laidTurn('left', -1.25), elbow: -0.7 },
};
/**
 * Où une main s'appuie quand le corps se penche au-dessus de la table, ou qu'elle gêne l'autre : assez loin devant pour que
 * le coude reste plus bas que l'épaule. À droite, elle passe les pièces prises, jusqu'à la quinzième, et s'ouvre un peu : tout
 * droit, si loin de côté, le poignet se casserait.
 */
export const SUPPORT: Record<Side, HandPosture> = {
  right: { ...LAID, grip: new Vector3(0.45, 0.7532, 0.25), turn: laidTurn('right', -0.1), elbow: -0.6, behind: 0.8 },
  left: { ...LAID, grip: new Vector3(-0.335, 0.7532, 0.17), turn: laidTurn('left', 0), elbow: -0.6, behind: 0.8 },
};
// Comment se tourne la main gauche sous le menton : les doigts vers la droite et vers le haut, penchée
// vers le petit doigt. Tournée autrement, elle entrait dans la poitrine.
const PROP = turned(-1.15, -0.59, 0.66);
/** Le menton posé sur le poing gauche, le coude au bord de la table. */
export const CHIN_REST: HandPosture = {
  ...LAID,
  // Le poignet, un peu à gauche, au-dessous et en avant du menton, puis le point sous la main.
  grip: new Vector3(-0.038, -0.066, -0.031).add(CHIN).add(new Vector3(0.03, -0.042, -0.12).applyQuaternion(PROP)),
  turn: PROP,
  flat: 0,
  fist: 0.65,
  elbow: -1.13,
  chin: 1,
};
/** La main gauche posée à côté de l'échiquier, l'avant-bras sur la table. */
export const SIDE_REST: HandPosture = { ...LAID, grip: new Vector3(-0.31, 0.7532, 0.29), turn: laidTurn('left', -0.3), elbow: -0.75, behind: 0.8 };
/** Où va la main gauche, selon l'habitude du moment. */
const PLACES: Record<Place, HandPosture> = { edge: REST.left, side: SIDE_REST, chin: CHIN_REST };
/**
 * Où se retire une main, le temps que l'autre joueur prenne une pièce juste devant elle : la paume s'appuie au bord de la
 * table, et le pouce le dépasse.
 */
export const RETREAT: Record<Side, HandPosture> = {
  right: { ...REST.right, grip: REST.right.grip.clone().setZ(0.381) },
  left: { ...REST.left, grip: REST.left.grip.clone().setZ(0.374) },
};
// De combien le dos se penche sur la main qui porte le menton, en degrés, et à partir d'où il passe au-dessus de l'autre
// main. Au repos, c'est son siège qui le dit.
const LEAN = { chin: 18, far: 27 };
// Avec quelle hâte un dos revient dans ce qui le porte : plus c'est grand, plus il y est vite. Il se calcule par pas, en secondes.
const SINK = { pace: 9, step: 1 / 120 };
/** Où vont les mains de quelqu'un quand elles ne jouent pas. */
interface Haven {
  rest: Record<Side, HandPosture>;
  support: Record<Side, HandPosture>;
  retreat: Record<Side, HandPosture>;
  places: Record<Place, HandPosture>;
}

const HAVENS = new Map<number, Haven>();
/**
 * Les mêmes places pour qui s'adosse : une main posée n'y retient plus le dos, qui part aussi loin que le permet son siège.
 * La même place reste le même objet, pour quelqu'un comme pour ce qu'on prévoit de lui : c'est ainsi qu'une main sait
 * qu'elle y est déjà, et n'y retourne pas.
 */
function havenOf({ lean }: Comfort): Haven {
  if (lean >= 0) return { rest: REST, support: SUPPORT, retreat: RETREAT, places: PLACES };
  const before = HAVENS.get(lean);
  if (before) return before;
  const freed = new Map<HandPosture, HandPosture>();
  const free = (hand: HandPosture) => {
    const known = freed.get(hand) ?? { ...hand, lean };
    freed.set(hand, known);
    return known;
  };
  const both = ({ right, left }: Record<Side, HandPosture>) => ({ right: free(right), left: free(left) });
  const { edge, side, chin } = PLACES;
  const haven = { rest: both(REST), support: both(SUPPORT), retreat: both(RETREAT), places: { edge: free(edge), side: free(side), chin: free(chin) } };
  HAVENS.set(lean, haven);
  return haven;
}

// Plus près d'une main, en mètres, celle qui joue passerait à travers ; en face, elle arrive par devant.
const CROWDED = { own: 0.15, rival: 0.23 };
// L'air que veut un bras autour de lui quand un autre vient jouer, en mètres.
const AIR = 0.04;

// Par où passe une main qui va au menton, ou en vient, en mètres : plus en avant et plus haut que la ligne droite. Elle quitte
// la table avant d'avancer, et arrive par-dessous. Tout droit, elle frôle la poitrine, et le coude, qui passe de derrière
// à devant, fait un demi-tour quatre fois plus vif.
const TO_CHIN = { ahead: 0.1, above: 0.14 };
// La part du chemin du menton à la table après laquelle l'autre main peut partir.
const DOWN = 0.83;
/** L'air que laisse la main autour d'elle quand elle choisit son chemin, en mètres. */
const MARGIN = 0.003;
/** De combien ses doigts serrent la pièce qu'ils prennent, tiennent ou lâchent, en mètres. */
const PINCHED = 0.002;
// De combien une pièce avance au plus, en mètres, entre deux endroits où l'on regarde comment la main la tient : moins que
// la tête d'une pièce.
const STRIDE = 0.012;
// Plus loin d'elle, en mètres, ils ne la serrent plus : ils l'évitent comme les autres.
const NEAR = 0.015;

/** Un autre bras ; `seen` y amène un point vu de cette place. */
function barrierOf(cover: () => Cover, seen: (at: Vector3) => Vector3): Barrier {
  return {
    near: (center, radius) => depthUnder(cover(), seen(center), radius) > 0,
    depth: (at) => depthUnder(cover(), seen(at)),
  };
}

/** De combien ce chemin, vu d'en haut, est plus long que la ligne droite. */
function strayOf(path: readonly Vector3[]): number {
  const apart = (one = new Vector3(), other = one) => Math.hypot(one.x - other.x, one.z - other.z);
  return path.reduce((sum, at, index) => sum + apart(at, path[index - 1]), 0) - apart(path[0], path.at(-1));
}

/** L'autre main. */
export function otherSide(side: Side): Side {
  return side === 'right' ? 'left' : 'right';
}

/** Par où se tient cette pièce quand son pied est là, dans le repère de la scène. */
export function gripOf({ piece }: PieceMesh, { x, y, z }: Vector3): Vector3 {
  return new Vector3(x, TABLE.height + y + HOLDS[piece.type].height, z);
}

/** Quelqu'un à sa place : son corps, ce qu'il fait, et où vont ses mains. */
export class Seat {
  posture: Posture;
  /** Qui est assis en face, s'il y a quelqu'un. */
  rival: Seat | undefined;
  habits: Habits;
  private readonly trips: Partial<Record<Side, Trip>> = {};
  /** Les pièces que serre chaque main au bout de son trajet. */
  private readonly pinched: Record<Side, readonly PieceMesh[]> = { right: [], left: [] };
  /** Les mains parties depuis `foresee`, ou que cette place prévue a lancées. */
  private readonly launched = new Set<Side>();
  private readonly turn: 1 | -1;
  private readonly haven: Haven;
  /** Où en est son dos qui se laisse aller, où le voudraient ses mains, en degrés, et à quelle vitesse il y va. */
  private back: { lean: number; due: number; speed: number } | undefined;

  constructor(
    readonly color: Color,
    readonly body: Body,
    private readonly pieces: PieceSet,
  ) {
    this.turn = color === 'w' ? 1 : -1;
    this.habits = new Habits(this.turn);
    this.haven = havenOf(body.comfort);
    this.posture = this.resting();
  }

  /** De combien son dos se penche à cet instant, en degrés. */
  get lean(): number {
    return Math.max(this.sunk, this.body.leanOf(this.posture));
  }

  /** Le moins que son dos se penche à cet instant, en degrés : il suit une main qui part, mais revient sans hâte. */
  get sunk(): number {
    return this.back?.lean ?? -Infinity;
  }

  /**
   * Fait passer ce temps, en secondes, sur un dos qui revient dans ce qui le porte. Ses mains le ramènent, et il
   * s'arrêterait net quand l'une passe devant l'autre : d'un coussin à la table, cela se voit. Mais une main qui porte une
   * pièce a choisi sa prise pour un dos qui la suit : il la suit alors, et ne fait que rattraper ce qu'il avait de retard.
   */
  recline(seconds: number, carrying = false): void {
    if (this.body.comfort.lean >= 0) return;
    const due = this.body.leanOf(this.posture);
    const back = this.back ?? { lean: due, due, speed: 0 };
    if (carrying) Object.assign(back, { lean: due + (back.lean - back.due) * Math.exp(-SINK.pace * seconds), speed: 0 });
    for (let left = carrying ? 0 : seconds; left > 1e-9; left -= SINK.step) {
      const step = Math.min(left, SINK.step);
      back.speed += (SINK.pace * SINK.pace * (due - back.lean) - 2 * SINK.pace * back.speed) * step;
      back.lean += back.speed * step;
      if (back.lean <= due) Object.assign(back, { lean: due, speed: 0 });
    }
    this.back = { ...back, due };
  }

  /** Un point de la scène, vu de cette place ; l'inverse est le même calcul. */
  see(at: Vector3, seen = new Vector3()): Vector3 {
    return seen.set(this.turn * at.x, at.y, this.turn * at.z);
  }

  /** Se remet d'un coup au repos. */
  settle(): void {
    this.posture = this.resting();
    this.back = undefined;
    this.habits = new Habits(this.turn);
    this.trips.right = undefined;
    this.trips.left = undefined;
  }

  /**
   * Cette place dans tant de pas, si aucune main ne part d'ici là : le coup suivant s'y cherche d'avance,
   * pendant que celle-ci continue.
   */
  foresee(steps: number): Seat {
    const then = new Seat(this.color, this.body, this.pieces);
    then.posture = { ...this.postureIn(steps), gaze: this.posture.gaze.clone() };
    then.habits.place = this.habits.place;
    for (const side of SIDES) {
      const trip = this.trips[side];
      if (trip && trip.step + steps < trip.steps) then.trips[side] = { ...trip, step: trip.step + steps };
      then.pinched[side] = this.pinched[side];
    }
    this.launched.clear();
    return then;
  }

  /** Vrai si aucune main n'est partie depuis `foresee` : ce qu'on y a prévu tient toujours. */
  get steady(): boolean {
    return this.launched.size === 0;
  }

  /** Lance les mains qu'a lancées cette place prévue, à l'instant prévu. */
  adopt(then: Seat): void {
    for (const side of then.launched) {
      this.trips[side] = then.trips[side];
      this.pinched[side] = then.pinched[side];
    }
    this.habits.place = then.habits.place;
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
    this.put(side, handOf(trip));
    const there = trip.step === trip.steps;
    if (there) this.trips[side] = undefined;
    return there;
  }

  /**
   * Lance la main vers la pièce, et rend comment elle la tiendra jusqu'au bout de son trajet ; `left`
   * est celle qu'elle vient de poser. Si l'autre main quitte le menton, celle-ci attend qu'elle soit
   * presque à la table.
   */
  *seek(side: Side, mesh: PieceMesh, left?: PieceMesh): Search<Hold> {
    const hold = yield* this.holdFor(side, mesh);
    const to = this.holdOn(side, mesh, mesh.position, hold, 0);
    yield* this.goTo(side, to, left ? [mesh, left] : [mesh], this.delayOf(side));
    // L'autre, qui part au même instant, ne savait pas encore que le dos se pencherait ainsi.
    if (yield* this.review(otherSide(side))) yield* this.review(side);
    return hold;
  }

  /** Combien de pas cette main attend avant de partir : que l'autre ait quitté le menton. */
  private delayOf(side: Side): number {
    const other = this.trips[otherSide(side)];
    return other?.from.chin ? DOWN * (other.steps - other.step) : 0;
  }

  /** Tient la pièce ainsi, là où elle est. */
  hold(side: Side, mesh: PieceMesh, hold: Hold): void {
    this.put(side, this.holdOn(side, mesh, mesh.position, hold, this.pieces.shareOf(mesh)));
  }

  /** Ramène la main au repos ; `left` est la pièce qu'elle vient de poser. */
  *goHome(side: Side, left?: PieceMesh): Search<boolean> {
    const home = side === 'left' ? this.haven.places[this.habits.place] : this.haven.rest.right;
    if (this.bound(side) === home) return false;
    yield* this.goTo(side, home, left && [left]);
    return true;
  }

  /** Ramène les deux mains au repos, celle qui vient de poser cette pièce d'abord. */
  *leave(side: Side, left: PieceMesh): Search<void> {
    yield* this.goHome(side, left);
    if (yield* this.goHome(otherSide(side))) yield* this.review(side);
  }

  /**
   * Écarte l'autre main, qui s'appuie sur la table, si le dos doit se pencher loin au-dessus d'elle
   * pour mener cette pièce, ou si la pièce passe trop près.
   */
  *makeRoom(side: Side, mesh: PieceMesh): Search<void> {
    const other = otherSide(side);
    if (this.bound(other) === this.haven.support[other]) return;
    const { grip } = this.posture[other];
    const crowded = this.pieces.routeOf(mesh, 5).some((at) => {
      const hand = this.handOn(side, mesh, at, EASY);
      return (
        Math.hypot(hand.grip.x - grip.x, hand.grip.z - grip.z) < CROWDED.own ||
        this.body.leanOf({ ...this.posture, [side]: hand }) > LEAN.far
      );
    });
    if (crowded) yield* this.goTo(other, this.haven.support[other]);
  }

  /** Retire les bras contre lesquels passerait l'autre joueur, qui mène cette pièce de cette main. */
  *makeWay(player: Seat, playing: Side, mesh: PieceMesh): Search<void> {
    this.body.attempt(this.postureIn(Infinity));
    const crowded = { right: false, left: false };
    const covers = { right: this.body.coverOf('right'), left: this.body.coverOf('left') };
    const seen = new Vector3();
    for (const at of this.pieces.routeOf(mesh, 5)) {
      yield;
      const hand = player.handOn(playing, mesh, at, EASY);
      player.body.attempt(player.leaning({ ...player.posture, [playing]: hand }));
      for (const side of SIDES) {
        const { grip } = this.bound(side);
        this.see(at, seen);
        if (Math.hypot(seen.x - grip.x, seen.z - grip.z) < CROWDED.rival) crowded[side] = true;
        player.body.feel(playing, (point) => {
          if (depthUnder(covers[side], across(point, seen), AIR) > 0) crowded[side] = true;
          return crowded[side];
        });
      }
    }
    for (const side of SIDES) {
      if (!crowded[side] || this.bound(side) === this.haven.retreat[side]) continue;
      // Une fois l'autre passé, elle rentre au bord de la table : ailleurs, il lui faudrait en revenir aussitôt pour jouer.
      if (side === 'left') this.habits.place = 'edge';
      yield* this.goTo(side, this.haven.retreat[side]);
    }
  }

  /** Le dos se penche autant que le menton s'appuie sur la main. */
  private leaning(posture: Posture): Posture {
    return { ...posture, lean: MathUtils.lerp(this.body.comfort.lean, LEAN.chin, posture.left.chin) };
  }

  private resting(): Posture {
    return { ...this.haven.rest, lean: this.body.comfort.lean, gaze: MIDDLE.clone(), breath: 0 };
  }

  /** La posture que la main a prise, ou qu'elle va prendre. */
  private bound(side: Side): HandPosture {
    return this.trips[side]?.to ?? this.posture[side];
  }

  /** Où en sera cette main dans tant de pas, si elle continue. */
  private handIn(side: Side, steps: number): HandPosture {
    const trip = this.trips[side];
    return trip ? handOf(trip, steps) : this.posture[side];
  }

  /** Ce que fera le corps dans tant de pas. */
  private postureIn(steps: number): Posture {
    return this.leaning({ ...this.posture, right: this.handIn('right', steps), left: this.handIn('left', steps) });
  }

  private put(side: Side, hand: HandPosture): void {
    this.posture = this.leaning({ ...this.posture, [side]: hand });
  }

  /** Cette main maintenant, et le dos penché comme il l'est. */
  private leaving(side: Side): HandPosture {
    return { ...this.posture[side], lean: this.body.leanOf(this.posture) };
  }

  /** De combien le dos se penche pour cette main, l'autre posée au bord de la table. */
  private leanFor(side: Side, hand: HandPosture): number {
    return this.body.leanOf(this.leaning({ ...this.posture, ...this.haven.rest, [side]: hand }));
  }

  /** La main sur cette pièce, son pied posé là, dans le repère de la scène. */
  private handOn(side: Side, mesh: PieceMesh, at: Vector3, grasp: Grasp, open = 0): HandPosture {
    return handAt(side, this.see(gripOf(mesh, at)), grasp, HOLDS[mesh.piece.type].radius, open);
  }

  /**
   * Ce qui entourera cette main dans tant de pas, `things` mis à part : le dos penché pour les deux mains, et
   * les trois autres bras là où ils en seront alors, avec son propre tronc.
   */
  private watch(side: Side): (steps: number, things: Depth) => Around {
    const { body, rival } = this;
    const other = otherSide(side);
    const still = !this.trips[other] && !rival?.moving;
    const seen = new Vector3();
    const own: Barrier[] = [
      ...body.trunkParts,
      // L'autre bras suit le dos : il est là où l'essai vient de le mettre.
      barrierOf(() => body.coverOf(other), (at) => at),
    ];
    const known = new Map<number, Omit<Around, 'depth'>>();
    const sceneIn = (step: number) => {
      const before = known.get(step);
      if (before) return before;
      rival?.body.attempt(rival.postureIn(step));
      const facing = SIDES.flatMap((one) => {
        const cover = rival?.body.coverOf(one);
        return cover ? [barrierOf(() => cover, (at) => across(at, seen))] : [];
      });
      const posture = this.leaning({ ...this.posture, [other]: this.handIn(other, step) });
      const scene = { posture, others: [...own, ...facing] };
      known.set(step, scene);
      return scene;
    };
    /** Ce point, vu de la table. */
    const onTable = (at: Vector3) => {
      const point = this.see(at, seen);
      point.y -= TABLE.height;
      return point;
    };
    return (steps, things) => ({
      ...sceneIn(still ? 0 : Math.round(steps)),
      depth: Object.assign((at: Vector3) => things(onTable(at)), {
        near: (center: Vector3, radius: number) => things.near?.(onTable(center), radius) ?? true,
      }),
    });
  }

  /** Ce qui est posé, et ces pièces que la main serre. */
  private thingsAround(pinched: readonly PieceMesh[]): Depth {
    const close = pinched.map((mesh) => this.pieces.solid(mesh, mesh.position, -PINCHED));
    return deepest(this.pieces.solids(MARGIN, pinched), ...close);
  }

  /** La même main à cette part du trajet : elle passe d'une prise à l'autre pendant que la pièce est en l'air. */
  private holdOn(side: Side, mesh: PieceMesh, at: Vector3, hold: Hold, share: number, open = 0): HandPosture {
    const turned = turnedBy(hold, share);
    const grasped = (grasp: Grasp) => this.handOn(side, mesh, at, grasp, open);
    let hand = grasped(turned === 1 ? hold.put : hold.take);
    if (turned > 0 && turned < 1) hand = between(hand, grasped(hold.put), turned);
    const [from, to] = hold.leans ?? [0, 0];
    return { ...hand, lean: MathUtils.lerp(from, to, MathUtils.smootherstep(share, 0, 1)) };
  }

  /** Comment la main tient le mieux cette pièce, de bout en bout de son trajet. */
  private *holdFor(side: Side, mesh: PieceMesh): Search<Hold> {
    const { pieces, body } = this;
    const around = this.watch(side);
    const solids = pieces.solids(MARGIN, pieces.inAir);
    const easy = this.handOn(side, mesh, mesh.position, EASY);
    const reaching = this.delayOf(side) + stepsOf(this.leaving(side), easy, 0.05, this.leanFor(side, easy));
    const sparse = pieces.momentsOf(mesh, 13);
    const longest = Math.max(...sparse.map(({ at }, index) => at.distanceTo(sparse[index - 1]?.at ?? at)));
    const finer = Math.max(1, Math.ceil(longest / STRIDE));
    const moments = pieces.momentsOf(mesh, 12 * finer + 1);
    const leaned = this.leaned(side, mesh, moments);
    const places = moments.map(({ after, at }, place): Along => {
      const share = place / (moments.length - 1);
      const hand = (hold: Hold) => this.holdOn(side, mesh, at, leaned(hold), share, share % 1 === 0 ? 1 : 0);
      const things = deepest(solids, pieces.solid(mesh, at, -PINCHED));
      // Où seront alors les autres ne se calcule qu'à l'essai : tous d'un coup, ils arrêteraient l'image.
      const scene = () => around(reaching + after, things);
      return {
        share,
        main: place % finer === 0,
        strains: (grasp, elbows) => body.strainsFor({ ...scene().posture, [side]: hand(steady(grasp)) }, side, elbows),
        attempt: (hold, enough) => {
          const { posture, depth, others } = scene();
          const touched = touchOf(body, { ...posture, [side]: hand(hold) }, side, depth, enough, others);
          return { ...touched, strain: body.strainOf(side) };
        },
      };
    });
    const route = sparse.map(({ at }) => at);
    const straying = strayOf(route);
    // Une pièce fait parfois un détour, comme la tour autour du roi : la main n'y est pour rien.
    const loopOf = (hold: Hold) => {
      const wrists = route.map((at, place) => wristOf(side, this.holdOn(side, mesh, at, hold, place / (route.length - 1))));
      return Math.max(0, strayOf(wrists) - straying);
    };
    if (!pieces.pushing) return leaned(yield* seekHold(places, undefined, loopOf));

    // Une prise : l'autre pièce s'écarte de cette main, et cela dépend de comment elle tient.
    const plans = new Map<Hold, Sidestep>();
    const skinFor = (hold: Hold) => this.skinAlong(side, mesh, leaned(hold));
    const planFor = function* (hold: Hold): Search<Sidestep> {
      const plan = plans.get(hold) ?? (yield* pieces.seekSidestep(skinFor(hold)));
      plans.set(hold, plan);
      return plan;
    };
    const chosen = yield* seekHold(places, function* (hold) {
      return (yield* planFor(hold)).left;
    }, loopOf);
    pieces.stepAside(yield* planFor(chosen));
    return leaned(chosen);
  }

  /**
   * Dit d'une tenue de combien le dos se penche aux deux bouts du trajet de cette pièce : entre les deux, il avance avec elle.
   * Déjà penché, il ne se redresse pas pour la prendre s'il doit se pencher encore pour la poser.
   */
  private leaned(side: Side, mesh: PieceMesh, moments: readonly Moment[]): (hold: Hold) => Hold {
    const known = new Map<string, number>();
    const now = this.body.leanOf(this.posture);
    // La hauteur du coude n'y change rien : la même main sert à toutes.
    const leanAt = (place: number, grasp: Grasp) => {
      const key = [place, grasp.dive, grasp.yaw, grasp.roll, grasp.twist].join();
      const lean = known.get(key) ?? this.leanFor(side, this.handOn(side, mesh, moments.at(place)?.at ?? mesh.position, grasp));
      known.set(key, lean);
      return Math.min(MOST_LEAN, lean + (grasp.bow ?? 0));
    };
    return (hold) => {
      const [from, to] = [leanAt(0, hold.take), leanAt(-1, hold.put)];
      return { ...hold, leans: [Math.max(from, Math.min(now, to)), to] };
    };
  }

  /** De combien la main qui mène cette pièce ainsi entre dans une autre, à chaque pas du trajet. */
  private skinAlong(side: Side, mesh: PieceMesh, hold: Hold): Pushing {
    const known = new Map<number, Vector3[]>();
    const skinAt = (step: number) => {
      const before = known.get(step);
      if (before) return before;
      const { at, last } = this.pieces.momentOf(mesh, step);
      const hand = this.holdOn(side, mesh, at, hold, this.pieces.shareOf(mesh, step), last ? 1 : 0);
      this.body.attempt(this.leaning({ ...this.posture, [side]: hand }));
      const skin: Vector3[] = [];
      this.body.feel(side, (point) => {
        const seen = this.see(point);
        seen.y -= TABLE.height;
        if (Math.hypot(seen.x - at.x, seen.z - at.z) < 0.12) skin.push(seen);
      });
      known.set(step, skin);
      return skin;
    };
    return (step, other, at) => {
      const solid = this.pieces.solid(other, at, 0);
      return skinAt(step).reduce((depth, point) => Math.max(depth, solid(point)), 0);
    };
  }

  /**
   * Lance la main vers cette posture, mais pas avant `least` pas ; elle serre `pinched` au départ ou à
   * l'arrivée.
   */
  private *goTo(side: Side, to: HandPosture, pinched: readonly PieceMesh[] = [], least = 0): Search<void> {
    const waits = this.trips[otherSide(side)] !== undefined || this.rival?.moving === true;
    // Le dos part et arrive avec la main. S'il ne faisait que la suivre, il attendrait qu'elle soit loin, puis partirait d'un coup.
    const from = this.leaving(side);
    const lean = Math.max(to.lean, this.leanFor(side, to));
    const way = from.chin === to.chin ? {} : TO_CHIN;
    this.trips[side] = yield* seekTrip(from, to, this.touchedBy(side, pinched), { least, ...way, lean, waits, straight: pinched.length > 0 });
    this.pinched[side] = pinched;
    this.launched.add(side);
  }

  /**
   * Relance cette main, si elle vient de partir et que son trajet touche quelque chose maintenant qu'on sait
   * où vont les autres : le dos se penche pour toutes ensemble. Rend vrai si elle repart autrement.
   */
  private *review(side: Side): Search<boolean> {
    const trip = this.trips[side];
    const pinched = this.pinched[side];
    if (!trip || trip.step > 0 || (yield* checkTrip(trip, this.touchedBy(side, pinched)))) return false;
    yield* this.goTo(side, trip.to, pinched, -trip.step);
    return true;
  }

  /** Ce que traverserait cette main, posée ainsi dans tant de pas, si elle serre ces pièces au bout de son trajet. */
  private touchedBy(side: Side, pinched: readonly PieceMesh[]): Touched {
    const around = this.watch(side);
    const [tight, loose] = [this.thingsAround(pinched), this.thingsAround([])];
    const grips = pinched.map((mesh) => this.see(gripOf(mesh, mesh.position)));
    return (hand, after, enough) => {
      const near = grips.some((grip) => grip.distanceTo(hand.grip) < NEAR);
      const { posture, depth, others } = around(after, near ? tight : loose);
      return touch(this.body, this.leaning({ ...posture, [side]: hand }), side, depth, enough, others);
    };
  }
}

/** Un point vu de la place d'en face. */
function across({ x, y, z }: Vector3, seen: Vector3): Vector3 {
  return seen.set(-x, y, -z);
}
