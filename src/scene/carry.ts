import { MathUtils, Path, Vector3 } from 'three';
import { STEP_SECONDS } from '../game/steps';
import type { Hand } from './settings';

/** Une pièce portée d'un point à un autre, dans le repère de l'échiquier. */
export interface Carry {
  from: Vector3;
  to: Vector3;
  /** Son chemin vu de dessus, x puis z : tout droit, sinon. */
  way?: Path;
  /** De combien la pièce s'élève au-dessus de la ligne qui joint les deux points. */
  lift: number;
  /** La part du geste que prend la montée, puis la descente : la moitié chacune, sinon. */
  rise?: number;
  fall?: number;
  /** Sa taille au départ : 0 pour une pièce qui apparaît. */
  scaleFrom: number;
  /** La main qui la porte, et donne au geste son rythme : `HAND`, sinon. */
  hand?: Hand;
  /**
   * D'une pièce qu'une autre pousse au ras de l'échiquier : quelle part de son chemin elle a faite, tous les
   * `EVERY` pas. Elle n'a ni rythme ni hauteur à elle.
   */
  pushed?: readonly number[];
  /**
   * D'une pièce emportée d'un seul élan : la longueur de chemin, en mètres, qu'elle aurait faite à chaque `GRAIN` du geste à
   * son rythme ordinaire.
   */
  lengths?: readonly number[];
}

/** De combien en combien de pas on regarde ce que touche une pièce qu'on pousse : une image. */
export const EVERY = 4;

/** Un trajet préparé en entier : seul son chemin peut rester à dire, s'il est droit. */
type Plan = Carry & Required<Omit<Carry, 'way' | 'pushed' | 'lengths'>>;

/** La place que prend une pièce, d'où qu'on la tourne : un cylindre autour de son axe. */
export interface Extent {
  height: number;
  radius: number;
}

/** Le trajet d'une pièce prise, et le pas où elle part, compté du départ de celle qui prend. */
export interface Exit {
  carry: Carry;
  delay: number;
}

/** Le geste, tant que les réglages n'en disent rien. */
export const HAND: Hand = { clearance: 8, handling: 0.35, travel: 1 };

/**
 * Jusqu'où une main se règle : le moins, le plus, et de combien en combien. Sa hauteur
 * ne descend pas à zéro, où la pièce frotterait l'échiquier ; et plus lent encore, le
 * trajet d'une prise se préparerait assez longtemps pour arrêter l'image.
 */
export const HAND_LIMITS = {
  clearance: [2, 40, 1],
  handling: [0.1, 1, 0.05],
  travel: [0.5, 4, 0.05],
} as const satisfies Record<keyof Hand, readonly [min: number, max: number, step: number]>;

// Une pièce qui apparaît le fait en cette part du geste, pendant qu'on la soulève.
const FADE = 0.3;
const MILLIMETRE = 0.001;
// Le rythme du trajet, quand `travel` vaut 1.
const SECONDS_PER_METRE = 1.4;
// La finesse avec laquelle un trajet se prépare, en mètres.
const SAMPLE = 0.001;
// La part du geste que peut prendre une montée ou une descente, de la plus douce,
// la moitié, à la plus raide.
const SHARES = Array.from({ length: 49 }, (_, index) => (50 - index) / 100);
const STEEPEST = 0.01;
/** La finesse, en part du geste, avec laquelle se mesure le chemin d'une pièce emportée d'un seul élan. */
const GRAIN = 1 / 160;
/** L'écart que gardent deux pièces qui se croisent de près, en mètres. */
export const GAP = 0.003;
// La part de son trajet qu'a faite, au plus, la pièce qui prend quand l'autre part.
const LATEST_EXIT = 0.75;
// Ce qu'une pièce a fait de chemin, en mètres, quand on voit qu'elle a bougé.
const LEAD = 0.01;
// De combien en combien la pièce prise s'enlève plus haut, en mètres, si l'autre vient
// droit sur elle. Une main ne la lève pas plus vite que `BRISK`, sauf si rien d'autre
// ne passe.
const EXIT_LIFT = 0.01;
const BRISK = 0.2;

function smooth(value: number): number {
  return MathUtils.smootherstep(value, 0, 1);
}

/** Ce qu'une pièce suit, vu de dessus : son chemin s'il est dit, sinon la ligne droite. */
type Route = Pick<Carry, 'from' | 'to' | 'way'>;

function lengthOf({ from, to, way }: Route): number {
  return way?.getLength() ?? from.distanceTo(to);
}

/** La durée du geste, en secondes : elle croît avec le chemin que fait la pièce. */
export function carrySeconds(carry: Carry): number {
  const { lift, hand = HAND } = carry;
  return hand.handling + (SECONDS_PER_METRE / hand.travel) * (lengthOf(carry) + 2 * lift);
}

/** La même durée, en pas entiers de l'animation. */
export function carrySteps(carry: Carry): number {
  if (carry.pushed) return EVERY * (carry.pushed.length - 1);
  return Math.ceil(carrySeconds(carry) / STEP_SECONDS);
}

/** Où passe la pièce à cette part de son chemin, sans compter ce qu'elle s'élève. */
function along({ from, to, way }: Route, travelled: number): Vector3 {
  // Écrite ainsi, et non par `lerp`, la pièce finit exactement au centre de sa case.
  const at = from
    .clone()
    .multiplyScalar(1 - travelled)
    .addScaledVector(to, travelled);
  if (!way) return at;
  const { x, y: z } = way.getPoint(travelled);
  return at.setX(x).setZ(z);
}

/** Quelle part de son chemin a faite une pièce qu'on pousse, à cette part du geste. */
function shareAt(pushed: readonly number[], progress: number): number {
  const place = Math.max(0, progress) * (pushed.length - 1);
  const before = Math.min(Math.floor(place), pushed.length - 1);
  const share = pushed[before] ?? 1;
  return share + (place - before) * ((pushed[before + 1] ?? share) - share);
}

/**
 * Quelle part de son chemin a faite une pièce emportée d'un seul élan, à cette part du geste : sa vitesse croît, puis
 * décroît, sans jamais passer 1,56 fois la moyenne.
 */
function surge(progress: number): number {
  // Une vitesse en (1 - |x|³)², x allant de -1 à 1.
  const x = 2 * MathUtils.clamp(progress, 0, 1) - 1;
  return 0.5 + (0.5 * (x - 0.5 * x * Math.abs(x) ** 3 + x ** 7 / 7)) / (0.5 + 1 / 7);
}

/** À quelle part du geste ordinaire une pièce a fait cette part de son chemin. */
function whenGone(lengths: readonly number[], share: number): number {
  const gone = share * (lengths.at(-1) ?? 0);
  const next = Math.max(1, lengths.findIndex((length) => length >= gone));
  const [from, to] = [lengths[next - 1] ?? 0, lengths[next] ?? 0];
  return (next - 1 + (to > from ? (gone - from) / (to - from) : 0)) / (lengths.length - 1);
}

/** Où est la pièce, et sa taille, à cette part du geste, de 0 à 1. */
export function carryPose(carry: Carry, elapsed: number): { position: Vector3; scale: number } {
  const { lift, rise = 0.5, fall = 0.5, scaleFrom, pushed, lengths } = carry;
  if (pushed) return { position: along(carry, shareAt(pushed, elapsed)), scale: 1 };
  const progress = lengths ? whenGone(lengths, surge(elapsed)) : elapsed;
  // La pièce avance pendant qu'elle monte : une main ne lève pas d'abord, pour
  // avancer ensuite.
  const position = along(carry, smooth(progress));
  position.y += lift * smooth(Math.min(progress / rise, (1 - progress) / fall));

  return { position, scale: scaleFrom + (1 - scaleFrom) * smooth(progress / FADE) };
}

/** Où est la pièce à chaque pas de son trajet, du départ à l'arrivée. */
export function carryPath(carry: Carry): Vector3[] {
  const steps = carrySteps(carry);
  return Array.from({ length: steps + 1 }, (_, step) => carryPose(carry, step / steps).position);
}

/**
 * Le chemin le plus court d'une tour qui roque, quand elle contourne son roi à cette
 * distance de lui : tout droit jusqu'à l'arrondi, puis tout droit jusqu'à sa case. Elle
 * passe derrière lui, du côté du bord de l'échiquier : devant, il y a des pions.
 */
export function wayBehind(king: Vector3, from: Vector3, to: Vector3, distance: number): Path {
  const outward = Math.sign(king.z);
  /** L'angle, vu du roi, où le chemin quitte l'arrondi pour aller droit vers ce point. */
  const leaves = ({ x }: Vector3) =>
    outward * (Math.PI / 2 - Math.sign(x - king.x) * Math.asin(distance / Math.abs(x - king.x)));
  const [start, end] = [leaves(from), leaves(to)];
  return new Path()
    .moveTo(from.x, from.z)
    // Un premier arc commence où il veut : three.js ne le relie pas au départ.
    .lineTo(king.x + distance * Math.cos(start), king.z + distance * Math.sin(start))
    .absarc(king.x, king.z, distance, start, end, Math.sign(from.x - king.x) !== outward)
    .lineTo(to.x, to.z);
}

/**
 * Le trajet le plus bas et le plus doux qui ne touche rien. `topAt` dit jusqu'où
 * monte ce que la pièce toucherait à cet endroit. Elle suit un seul arc, et ne
 * monte ou ne descend plus vite que si une autre est tout près d'un des deux bouts.
 * `lowest` la fait passer plus haut qu'il ne faudrait ; `hand` est la main qui la porte ;
 * `way`, le chemin qu'elle suit vu de dessus, si elle ne va pas tout droit.
 */
export function planCarry(
  from: Vector3,
  to: Vector3,
  topAt: (at: Vector3) => number,
  lowest = 0,
  hand = HAND,
  way?: Path,
): Plan {
  const route = { from, to, way };
  let lift = lowest;
  const samples = Math.ceil(lengthOf(route) / SAMPLE);
  for (let sample = 0; sample <= samples; sample += 1) {
    const at = along(route, sample / samples);
    lift = Math.max(lift, topAt(at) - at.y + hand.clearance * MILLIMETRE);
  }

  const arc = { ...route, lift, scaleFrom: 1, hand };
  const steps = carrySteps(arc);
  const middle = Math.floor(steps / 2);
  const touches = (carry: Carry, first: number, last: number) => {
    for (let step = first; step <= last; step += 1) {
      const { position } = carryPose(carry, step / steps);
      if (position.y < topAt(position)) return true;
    }
    return false;
  };
  const rise = SHARES.find((share) => !touches({ ...arc, rise: share }, 0, middle));
  const fall = SHARES.find((share) => !touches({ ...arc, fall: share }, middle, steps));
  return { ...arc, rise: rise ?? STEEPEST, fall: fall ?? STEEPEST };
}

/**
 * Le même trajet, suivi d'un seul élan. Une montée raide se fait sinon en une petite part du geste : la pièce bondit,
 * s'arrête presque, puis repart. Ses pas ne tombent alors plus là où `planCarry` a regardé : s'ils touchent quelque chose,
 * d'un cheveu, elle monte ou descend un peu plus raide.
 */
export function evened(carry: Carry, topAt: (at: Vector3) => number): Carry {
  let { rise = 0.5, fall = 0.5 } = carry;
  for (;;) {
    const even = { ...carry, rise, fall, lengths: lengthsOf({ ...carry, rise, fall }) };
    const path = carryPath(even);
    const grazed = path.findIndex((at) => at.y < topAt(at));
    if (grazed < 0 || Math.min(rise, fall) <= STEEPEST) return even;
    if (grazed < path.length / 2) rise = Math.max(STEEPEST, rise - 0.01);
    else fall = Math.max(STEEPEST, fall - 0.01);
  }
}

/** La longueur que fait cette pièce depuis son départ, à chaque `GRAIN` du geste. */
function lengthsOf(carry: Carry): number[] {
  const count = Math.round(1 / GRAIN);
  let gone = 0;
  let last = carry.from;
  return Array.from({ length: count + 1 }, (_, index) => {
    const { position } = carryPose(carry, index / count);
    gone += index > 0 ? position.distanceTo(last) : 0;
    last = position;
    return gone;
  });
}

/**
 * Comment sort une pièce prise, pendant que l'autre arrive : sans que les deux se
 * touchent, et après que l'autre a bougé, chaque fois que c'est possible. Au plus bas,
 * si elle s'écarte assez vite ; sinon, quand l'autre vient droit sur elle, elle
 * s'enlève par-dessus. La même main porte les deux.
 */
export function planExit(
  from: Vector3,
  to: Vector3,
  topAt: (at: Vector3) => number,
  taken: Extent,
  taker: Extent & { carry: Carry },
): Exit {
  const { hand } = taker.carry;
  const arriving = carryPath(taker.carry);
  /** Vrai si les deux pièces sont plus proches que `GAP`, de côté comme en hauteur. */
  const touch = (at: Vector3, takenAt: Vector3) =>
    Math.max(
      // Sans `Math.hypot`, bien plus lente : une prise passe ici jusqu'à un million de fois.
      Math.sqrt((at.x - takenAt.x) ** 2 + (at.z - takenAt.z) ** 2) - taken.radius - taker.radius,
      at.y - takenAt.y - taken.height,
      takenAt.y - at.y - taker.height,
    ) < GAP;
  // Au plus tard, elle attend que l'autre la touche, encore sur sa case.
  const end = Math.floor(LATEST_EXIT * arriving.length);
  const latest = arriving.findIndex((at, step) => step === end || touch(at, from));
  const exitBy = (carry: Carry): Exit | undefined => {
    const leaving = carryPath(carry);
    for (let delay = latest; delay > 0; delay -= 1) {
      // Une fois sur la table, la pièce prise est hors d'atteinte.
      const met = leaving.some((takenAt, step) => touch(arriving[delay + step] ?? taker.carry.to, takenAt));
      if (!met) return { carry, delay };
    }
    return undefined;
  };
  /** Le pas où une pièce a visiblement quitté sa place, compté de son départ. */
  const moved = (carry: Carry) =>
    carryPath(carry).findIndex((at) => Math.floor(at.distanceTo(carry.from) / LEAD));
  const takerMoved = moved(taker.carry);
  /** Les montées à essayer pour ce trajet, de la plus douce qu'il permet à `steepest`. */
  const risesOf = ({ rise }: Plan, steepest: number) =>
    SHARES.filter((share) => share <= rise && share >= Math.min(steepest, rise));
  /**
   * La sortie à cette hauteur au moins : la montée la plus douce qui laisse l'autre
   * bouger la première, sinon la plus vive, qui part le plus tard.
   */
  const exitOver = (lift: number): Exit | undefined => {
    const carry = planCarry(from, to, topAt, lift, hand);
    let last: Exit | undefined;
    for (const rise of risesOf(carry, BRISK)) {
      const exit = exitBy({ ...carry, rise });
      if (exit && exit.delay + moved(exit.carry) >= takerMoved) return exit;
      last = exit ?? last;
    }
    return last;
  };

  // Au plus bas, puis de plus en plus haut, jusqu'à passer au-dessus de l'autre, où
  // qu'elle soit de son trajet.
  const climb = Math.max(...arriving.map(({ y }) => y)) + GAP;
  const lifts = Array.from(
    { length: Math.ceil(climb / EXIT_LIFT) },
    (_, index) => taker.height + index * EXIT_LIFT,
  );
  for (const lift of [0, ...lifts]) {
    const exit = exitOver(lift);
    if (exit) return exit;
  }
  // Sinon, tout en haut, aussi vive qu'il le faut ; et si rien ne passe, aussitôt, au plus raide.
  const highest = planCarry(from, to, topAt, taker.height + climb, hand);
  for (const rise of risesOf(highest, STEEPEST)) {
    const exit = exitBy({ ...highest, rise });
    if (exit) return exit;
  }
  return { carry: { ...highest, rise: STEEPEST }, delay: 1 };
}
