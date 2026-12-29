import { MathUtils, Vector3 } from 'three';
import { STEP_SECONDS } from '../game/steps';
import type { Hand } from './settings';

/** Une pièce portée d'un point à un autre, dans le repère de l'échiquier. */
export interface Carry {
  from: Vector3;
  to: Vector3;
  /** De combien la pièce s'élève au-dessus de la ligne qui joint les deux points. */
  lift: number;
  /** La part du geste que prend la montée, puis la descente : la moitié chacune, sinon. */
  rise?: number;
  fall?: number;
  /** Sa taille au départ : 0 pour une pièce qui apparaît. */
  scaleFrom: number;
  /** La main qui la porte, et donne au geste son rythme : `HAND`, sinon. */
  hand?: Hand;
}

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
// Une prise : l'écart que gardent les deux pièces, et la part de son trajet que la
// première a faite, au plus, quand l'autre part.
const GAP = 0.003;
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

/** La durée du geste, en secondes : elle croît avec le chemin que fait la pièce. */
export function carrySeconds({ from, to, lift, hand = HAND }: Carry): number {
  return hand.handling + (SECONDS_PER_METRE / hand.travel) * (from.distanceTo(to) + 2 * lift);
}

/** La même durée, en pas entiers de l'animation. */
export function carrySteps(carry: Carry): number {
  return Math.ceil(carrySeconds(carry) / STEP_SECONDS);
}

/** Où est la pièce, et sa taille, à cette part du geste, de 0 à 1. */
export function carryPose(carry: Carry, progress: number): { position: Vector3; scale: number } {
  const { from, to, lift, rise = 0.5, fall = 0.5, scaleFrom } = carry;
  // La pièce avance pendant qu'elle monte : une main ne lève pas d'abord, pour
  // avancer ensuite.
  const travelled = smooth(progress);
  const raised = smooth(Math.min(progress / rise, (1 - progress) / fall));

  // Écrite ainsi, et non par `lerp`, la pièce finit exactement au centre de sa case.
  const position = from
    .clone()
    .multiplyScalar(1 - travelled)
    .addScaledVector(to, travelled);
  position.y += lift * raised;

  return { position, scale: scaleFrom + (1 - scaleFrom) * smooth(progress / FADE) };
}

/** Où est la pièce à chaque pas de son trajet, du départ à l'arrivée. */
export function carryPath(carry: Carry): Vector3[] {
  const steps = carrySteps(carry);
  return Array.from({ length: steps + 1 }, (_, step) => carryPose(carry, step / steps).position);
}

/**
 * Le trajet le plus bas et le plus doux qui ne touche rien. `topAt` dit jusqu'où
 * monte ce que la pièce toucherait à cet endroit. Elle suit un seul arc, et ne
 * monte ou ne descend plus vite que si une autre est tout près d'un des deux bouts.
 * `lowest` la fait passer plus haut qu'il ne faudrait ; `hand` est la main qui la porte.
 */
export function planCarry(
  from: Vector3,
  to: Vector3,
  topAt: (at: Vector3) => number,
  lowest = 0,
  hand = HAND,
): Required<Carry> {
  let lift = lowest;
  const samples = Math.ceil(from.distanceTo(to) / SAMPLE);
  for (let sample = 0; sample <= samples; sample += 1) {
    const at = from.clone().lerp(to, sample / samples);
    lift = Math.max(lift, topAt(at) - at.y + hand.clearance * MILLIMETRE);
  }

  const arc = { from, to, lift, scaleFrom: 1, hand };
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
  const risesOf = ({ rise }: Required<Carry>, steepest: number) =>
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
