import type { PieceSymbol } from 'chess.js';
import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import type { HandPosture, Side } from './arm';
import type { Body, Posture } from './body';
import { SHOULDER } from './body';
import { type Search, finish } from './search';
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
  return { grip, turn: turned(0.6 * toward + sign * yaw, dive), flat: 0, fist: 0, open, held, elbow, behind: 0, chin: 0, lean: 0 };
}

/** Jusqu'où un point est enfoncé dans ce qui est sur la table, en mètres. */
export type Depth = (at: Vector3) => number;

/** Ce qu'une main ne traverse pas non plus : si une boule y touche peut-être, et de combien un point y est. */
export interface Barrier {
  near: (center: Vector3, radius: number) => boolean;
  depth: Depth;
}

// Plus haut que la plus haute pièce posée sur l'échiquier : rien n'y arrête une main.
const CEILING = TABLE.height + 0.13;

/**
 * Ce que le bras traverse dans cette posture : la somme des enfoncements de sa peau dans ce qui est sur la
 * table, et dans `others`. Passé `enough`, le reste ne se compte plus.
 */
export function touch(
  body: Body,
  posture: Posture,
  side: Side,
  depth: Depth,
  enough = Infinity,
  others: readonly Barrier[] = [],
): number {
  body.attempt(posture);
  const barriers = [{ near: ({ y }: Vector3, radius: number) => y - radius < CEILING, depth }, ...others];
  let sum = 0;
  let close = barriers;
  body.feel(
    side,
    (at) => {
      sum += close.reduce((deepest, barrier) => Math.max(deepest, barrier.depth(at)), 0);
      return sum > enough;
    },
    (center, radius) => {
      // La plus grande part de la peau est loin de tout : elle ne se regarde pas.
      close = barriers.filter((barrier) => barrier.near(center, radius));
      return close.length > 0;
    },
  );
  return sum;
}

/**
 * Ce que traverse une main qui prend ainsi, à un endroit du trajet de sa pièce. Passé `enough`, le reste ne
 * se compte plus. Un essai trop long se rend en recherche, qu'on mène par petits bouts.
 */
export type Trial = (grasp: Grasp, enough: number) => number | Search<number>;

/** Ce qui entoure la main à un endroit du trajet de sa pièce : le reste du corps, la table, et les autres. */
export interface Around {
  posture: Posture;
  depth: Depth;
  others: readonly Barrier[];
}

/**
 * La prise la plus naturelle qui ne traverse rien à aucun de ces endroits, ou celle qui traverse le moins. Les
 * premiers endroits sont ceux où elle se refuse le plus. `around` dit ce qui entoure la main à chacun, si cela
 * change en chemin ; `last`, ce qu'il reste à essayer d'une prise qui passe partout.
 */
export function chooseGrasp(...asked: Parameters<typeof seekGrasp>): Grasp {
  return finish(seekGrasp(...asked));
}

/** La même chose, un essai à la fois. */
export function seekGrasp(
  body: Body,
  posture: Posture,
  side: Side,
  hands: readonly ((grasp: Grasp) => HandPosture)[],
  depth: Depth,
  { around, last }: { around?: (place: number) => Around; last?: Trial | undefined } = {},
): Search<Grasp> {
  const trials = hands.map((hand, place): Trial => {
    const scene = around?.(place) ?? { posture, depth, others: [] };
    return (grasp, enough) =>
      touch(body, { ...scene.posture, [side]: hand(grasp) }, side, scene.depth, enough, scene.others);
  });
  return tryGrasps(last ? [...trials, last] : trials);
}

// Le nombre d'endroits où chaque prise s'essaie d'abord, puis de prises à essayer partout si aucune
// ne passe : les essayer toutes, partout, arrêterait l'image.
const FIRST = 3;
const BEST = 20;
// Après autant de prises qui passent aux premiers endroits et se refusent ailleurs, on garde la moins mauvaise.
const REFUSED = 12;

/** La prise la plus naturelle qui passe tous ces essais, ou celle qui y traverse le moins. */
export function pickGrasp(trials: readonly Trial[]): Grasp {
  return finish(tryGrasps(trials));
}

/** Ce que cette prise traverse à ces endroits, en plus de `already` ; passé `enough`, elle ne vaut plus rien. */
function* through(grasp: Grasp, places: readonly Trial[], enough: number, already = 0): Search<number> {
  let sum = already;
  for (const trial of places) {
    if (sum > enough) break;
    yield;
    const found = trial(grasp, enough - sum);
    sum += typeof found === 'number' ? found : yield* found;
  }
  return sum;
}

function* tryGrasps(trials: readonly Trial[]): Search<Grasp> {
  const [first, others] = [trials.slice(0, FIRST), trials.slice(FIRST)];
  // Les meilleures jusqu'ici, de la première à la dernière : une prise pire que toutes s'arrête là.
  const best: { grasp: Grasp; sum: number }[] = [];
  let refused = 0;
  for (const grasp of GRASPS) {
    const sum = yield* through(grasp, first, best[BEST - 1]?.sum ?? Infinity);
    if (sum === 0 && (yield* through(grasp, others, 0)) === 0) return grasp;
    if (sum === 0) refused += 1;
    if (refused > REFUSED) break;
    const rank = best.findIndex((other) => other.sum > sum);
    if (rank >= 0) best.splice(rank, 0, { grasp, sum });
    else best.push({ grasp, sum });
    best.length = Math.min(best.length, BEST);
  }
  let least = { grasp: EASY, sum: Infinity };
  for (const { grasp, sum } of best) {
    const total = yield* through(grasp, others, least.sum, sum);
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
    behind: mix(from.behind, to.behind),
    chin: mix(from.chin, to.chin),
    lean: mix(from.lean, to.lean),
  };
}
