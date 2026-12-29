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
}

/** La prise la plus naturelle : la main plonge de quarante degrés, le coude bas. */
export const EASY: Grasp = { dive: 0.7, yaw: 0, elbow: -0.35 };

/** Les prises à essayer, de la plus naturelle à la plus acrobatique. */
const GRASPS: Grasp[] = [0.45, 0.7, 0.95, 1.2, 1.45]
  .flatMap((dive) =>
    [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1].flatMap((yaw) =>
      [-0.8, -0.35, 0, 0.35].map((elbow) => ({ dive, yaw, elbow })),
    ),
  )
  .sort((one, other) => effort(one) - effort(other));

function effort({ dive, yaw, elbow }: Grasp): number {
  return Math.abs(dive - EASY.dive) + 0.8 * Math.abs(yaw) + 0.6 * Math.abs(elbow - EASY.elbow);
}

/** Une main tournée de tant vers la gauche, qui plonge de tant, et penche de tant vers son pouce. */
export function turned(yaw: number, dive: number, roll = 0): Quaternion {
  return new Quaternion().setFromEuler(new Euler(-dive, yaw, roll, 'YXZ'));
}

/** La main qui tient ce point de cette façon, vu du joueur. */
export function handAt(side: Side, grip: Vector3, { dive, yaw, elbow }: Grasp, held: number, open = 0): HandPosture {
  const sign = side === 'right' ? 1 : -1;
  const toward = Math.atan2(sign * SHOULDER.x - grip.x, SHOULDER.z - grip.z);
  return { grip, turn: turned(0.6 * toward + sign * yaw, dive), flat: 0, fist: 0, open, held, elbow, chin: 0 };
}

/** Jusqu'où un point est enfoncé dans ce qu'un bras ne doit pas traverser, en mètres. */
export type Depth = (at: Vector3) => number;

// Plus haut que la plus haute pièce posée sur l'échiquier : rien n'y arrête un bras.
const CEILING = TABLE.height + 0.13;

/**
 * Ce que le bras traverse dans cette posture : la somme des enfoncements de sa peau. Passé `enough`,
 * le reste ne se compte plus.
 */
export function touch(body: Body, posture: Posture, side: Side, depth: Depth, enough = Infinity): number {
  body.tryArm(side, posture);
  let sum = 0;
  body.feel(
    side,
    (at) => {
      sum += depth(at);
      return sum > enough;
    },
    CEILING,
  );
  return sum;
}

// Le nombre d'endroits où chaque prise s'essaie d'abord, puis de prises à essayer partout si aucune
// ne passe : les essayer toutes, partout, arrêterait l'image.
const FIRST = 3;
const BEST = 20;

/**
 * La prise la plus naturelle qui ne traverse rien à aucun de ces endroits, ou celle qui traverse
 * le moins. Les premiers endroits sont ceux où elle se refuse le plus.
 */
export function chooseGrasp(
  body: Body,
  posture: Posture,
  side: Side,
  hands: readonly ((grasp: Grasp) => HandPosture)[],
  depth: Depth,
): Grasp {
  /** Ce que cette prise traverse à ces endroits ; passé `enough`, elle ne vaut plus rien. */
  const through = (grasp: Grasp, places: typeof hands, enough: number, already = 0) => {
    let sum = already;
    for (const hand of places) {
      if (sum > enough) break;
      sum += touch(body, { ...posture, [side]: hand(grasp) }, side, depth, enough - sum);
    }
    return sum;
  };
  const [first, others] = [hands.slice(0, FIRST), hands.slice(FIRST)];
  // Les meilleures jusqu'ici, de la première à la dernière : une prise pire que toutes s'arrête là.
  const best: { grasp: Grasp; sum: number }[] = [];
  for (const grasp of GRASPS) {
    const sum = through(grasp, first, best[BEST - 1]?.sum ?? Infinity);
    if (sum === 0 && through(grasp, others, 0) === 0) return grasp;
    const rank = best.findIndex((other) => other.sum > sum);
    if (rank >= 0) best.splice(rank, 0, { grasp, sum });
    else best.push({ grasp, sum });
    best.length = Math.min(best.length, BEST);
  }
  let least = { grasp: EASY, sum: Infinity };
  for (const { grasp, sum } of best) {
    const total = through(grasp, others, least.sum, sum);
    if (total < least.sum) least = { grasp, sum: total };
  }
  return least.grasp;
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
    chin: mix(from.chin, to.chin),
  };
}
