import type { PieceSymbol } from 'chess.js';
import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import type { HandPosture, Side } from './arm';
import type { Body, Posture } from './body';
import { SHOULDER } from './body';
import { TABLE } from './table';

/** Par où les doigts tiennent chaque pièce : à quelle hauteur, et sur quel rayon ; en mètres. */
export const HOLDS: Record<PieceSymbol, { height: number; radius: number }> = {
  p: { height: 0.037, radius: 0.0103 },
  n: { height: 0.047, radius: 0.0125 },
  b: { height: 0.051, radius: 0.0115 },
  r: { height: 0.043, radius: 0.0158 },
  q: { height: 0.07, radius: 0.0145 },
  k: { height: 0.076, radius: 0.0138 },
};

/** Comment une main descend sur une pièce ; angles en radians. */
export interface Grasp {
  /** De combien elle plonge : 0 à plat, π/2 les doigts droit vers le bas. */
  dive: number;
  /** De combien elle tourne, à partir de la ligne qui va de l'épaule à la pièce. */
  yaw: number;
  /** De combien le coude se lève : 0 à l'horizontale, -π/2 s'il pend. */
  elbow: number;
  /** De combien elle bascule vers son pouce. */
  roll?: number;
  /** De combien le dos se penche de plus pour elle, en degrés. */
  bow?: number;
  /** De combien le buste se tourne de plus vers la gauche pour elle. */
  twist?: number;
}

/** La prise la plus naturelle : la main plonge de quarante degrés, le coude bas. */
export const EASY: Grasp = { dive: 0.7, yaw: 0, elbow: -0.35 };

/** Une main tournée de tant vers la gauche, qui plonge de tant, et penche de tant vers son pouce. */
export function turned(yaw: number, dive: number, roll = 0): Quaternion {
  return new Quaternion().setFromEuler(new Euler(-dive, yaw, roll, 'YXZ'));
}

/** La main qui tient ce point de cette façon, vu du joueur. */
export function handAt(side: Side, grip: Vector3, { dive, yaw, elbow, roll = 0, twist = 0 }: Grasp, held: number, open = 0): HandPosture {
  const sign = side === 'right' ? 1 : -1;
  const toward = Math.atan2(sign * SHOULDER.x - grip.x, SHOULDER.z - grip.z);
  return {
    grip,
    turn: turned(0.6 * toward + sign * yaw, dive, sign * roll),
    flat: 0,
    fist: 0,
    open,
    held,
    elbow,
    behind: 0,
    chin: 0,
    lean: 0,
    twist,
  };
}

/** Vrai si cette boule touche peut-être quelque chose. */
export type Near = (center: Vector3, radius: number) => boolean;

/** Jusqu'où un point est enfoncé dans ce qui est sur la table, en mètres, et si une boule y touche peut-être : oui, sans `near`. */
export interface Depth {
  (at: Vector3): number;
  near?: Near;
}

/** Plusieurs choses à la fois : la plus profonde. */
export function deepest(...things: readonly Depth[]): Depth {
  const depth = (at: Vector3) => things.reduce((most, thing) => Math.max(most, thing(at)), 0);
  return Object.assign(depth, { near: (center: Vector3, radius: number) => things.some(({ near }) => near?.(center, radius) ?? true) });
}

/** Ce qu'une main ne traverse pas non plus : si une boule y touche peut-être, et de combien un point y est. */
export interface Barrier {
  near: Near;
  depth: (at: Vector3) => number;
}

// Plus haut que la plus haute pièce posée sur l'échiquier : rien n'y arrête une main.
const CEILING = TABLE.height + 0.13;

/** Ce qu'un bras traverse, en mètres : en tout, et sa main à elle seule, où que soit le coude. */
export interface Touch {
  sum: number;
  hand: number;
}

/** Ce que le bras traverse en tout dans cette posture ; passé `enough`, le reste ne se compte plus. */
export function touch(...asked: Parameters<typeof touchOf>): number {
  return touchOf(...asked).sum;
}

/**
 * Ce que le bras traverse dans cette posture : la somme des enfoncements de sa peau dans ce qui est sur la
 * table, et dans `others`. Passé `enough`, le reste ne se compte plus.
 */
export function touchOf(
  body: Body,
  posture: Posture,
  side: Side,
  depth: Depth,
  enough = Infinity,
  others: readonly Barrier[] = [],
): Touch {
  body.attempt(posture);
  const { near = () => true } = depth;
  const things: Barrier = { near: (center, radius) => center.y - radius < CEILING && near(center, radius), depth };
  const barriers = [things, ...others];
  let sum = 0;
  let hand: number | undefined;
  let close = barriers;
  body.feel(
    side,
    (at) => {
      sum += close.reduce((most, barrier) => Math.max(most, barrier.depth(at)), 0);
      return sum > enough;
    },
    (center, radius, fore) => {
      if (fore) hand = sum;
      // La plus grande part de la peau est loin de tout : elle ne se regarde pas.
      close = barriers.filter((barrier) => barrier.near(center, radius));
      return close.length > 0;
    },
  );
  return { sum, hand: hand ?? sum };
}

/** Ce qui entoure la main à un endroit du trajet de sa pièce : le reste du corps, la table, et les autres. */
export interface Around {
  posture: Posture;
  depth: Depth;
  others: readonly Barrier[];
}

/** Une main entre deux postures. */
export function between(from: HandPosture, to: HandPosture, share: number): HandPosture {
  const mix = (one: number, other: number) => MathUtils.lerp(one, other, share);
  return {
    grip: from.grip.clone().lerp(to.grip, share),
    turn: from.turn.clone().slerp(to.turn, share),
    flat: mix(from.flat, to.flat),
    fist: mix(from.fist, to.fist),
    open: mix(from.open, to.open),
    held: mix(from.held, to.held),
    elbow: mix(from.elbow, to.elbow),
    behind: mix(from.behind, to.behind),
    chin: mix(from.chin, to.chin),
    lean: mix(from.lean, to.lean),
    twist: mix(from.twist ?? 0, to.twist ?? 0),
  };
}
