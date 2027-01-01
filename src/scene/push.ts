import { MathUtils, Vector3 } from 'three';
import { type Carry, EVERY, type Extent, carryPose } from './carry';
import type { Search } from './search';

/** Une direction où peut glisser une pièce qu'on pousse, jusqu'où l'échiquier y est libre, et ce qu'elle coûte. */
export interface Way {
  side: Vector3;
  room: number;
  cost: number;
}

/** Comment s'écarte une pièce qu'on pousse, à partir du départ de l'autre. */
export interface Sidestep {
  carry: Carry;
  /** Le pas où elle part. */
  delay: number;
  /** Ce qu'elle touche encore, en mètres : 0 si tout lui laisse la place. */
  left: number;
  /** Le plus grand bond qu'on lui demande d'une image à la suivante, en mètres : grand, si l'autre lui tombe dessus. */
  leap: number;
}

/**
 * Un plus grand bond d'une image à la suivante, en mètres, et la pièce prise n'a plus l'air poussée : l'autre lui arrive
 * par-dessus.
 */
export const SUDDEN = 0.009;

/** Vrai si une pièce qui s'écarte ainsi a l'air poussée : plus rien ne la touche, et elle ne bondit pas. */
export function looksPushed({ left, leap }: Pick<Sidestep, 'left' | 'leap'>): boolean {
  return left === 0 && leap < SUDDEN;
}

// Les directions à essayer, en degrés depuis le sens du coup : plus écartée, elle n'aurait plus l'air poussée.
const ANGLES = [0, 15, -15, 30, -30, 45, -45, 55, -55];
// Jusqu'où regarder si l'échiquier est libre, et de combien en combien, en mètres.
const ROOM = { most: 0.08, stride: 0.001 };
// Poussée à moins de cinquante degrés de droit devant qui prend, elle finirait cachée derrière l'autre.
const HIDDEN = Math.cos(MathUtils.degToRad(50));

// L'autre n'est à portée que plus près de sa case, en mètres.
const NEAR = 0.1;
// L'air entre les deux, en mètres : presque rien tant qu'elle est poussée ; à la fin, la place des doigts qui viendront la
// prendre. Elle le gagne sur les deux derniers centimètres de l'autre, d'un petit élan qui la mène au bout avant elle.
const AIR = { touching: 0.001, last: 0.004, from: 0.02, to: 0.004 };
// En combien d'images elle prend sa vitesse : elle part une image avant qu'on la touche, plutôt que d'un coup sec.
const SOFT = 2;
// Combien de fois au plus l'avancer, à une image, jusqu'à ce que rien ne la touche ; de combien au moins, et ce qu'on
// tient pour rien, en mètres.
const NUDGE = { most: 24, least: 0.0002, none: 1e-5 };
// Ce que coûte ce qu'elle touche encore, puis un bond de plus de six millimètres, à côté de sa direction.
const COST = { left: 300, leap: 100, brisk: 0.006 };

function airAt(away: number): number {
  if (away < AIR.to) return AIR.last + away;
  return MathUtils.mapLinear(Math.min(away, AIR.from), AIR.to, AIR.from, AIR.last + AIR.to, AIR.touching);
}

/**
 * Vers où peut glisser une pièce poussée dans ce sens, du mieux au moins bien : dans le sens du coup, sauf droit devant
 * qui prend, et alors du côté de ses derniers doigts. `ahead` est devant lui, `free` dit où l'échiquier est libre.
 */
export function waysFrom(home: Vector3, push: Vector3, ahead: Vector3, free: (at: Vector3) => boolean): Way[] {
  const up = new Vector3(0, 1, 0);
  const right = ahead.clone().cross(up);
  return ANGLES.map((angle) => {
    const side = push.clone().applyAxisAngle(up, MathUtils.degToRad(angle));
    let room = 0;
    while (room < ROOM.most && free(home.clone().addScaledVector(side, room + ROOM.stride))) room += ROOM.stride;
    const cost = Math.abs(angle) / 60 + 5 * Math.max(0, side.dot(ahead) - HIDDEN) + 0.1 * Math.max(0, -side.dot(right));
    return { side, room, cost };
  }).sort((one, other) => one.cost - other.cost);
}

/** Une image où l'autre pièce est tout près de sa case. */
interface Glimpse {
  step: number;
  at: Vector3;
  air: number;
}

/**
 * Comment la pièce posée en `home` s'écarte de `taker`, qui vient prendre sa case : sans quitter l'échiquier, et de ce
 * qu'il faut à chaque image pour que ni l'autre ni la main n'y entrent. `touched` dit de combien elle entre dans la
 * main, posée là à ce pas.
 */
export function* seekPush(
  home: Vector3,
  taken: Extent,
  taker: Extent & { carry: Carry; steps: number },
  ways: readonly Way[],
  touched: (step: number, at: Vector3) => number,
): Search<Sidestep> {
  // Les images se comptent depuis la fin : la pièce poussée s'arrête avec l'autre.
  const near: Glimpse[] = [];
  for (let { steps: step } = taker; step >= 0; step -= EVERY) {
    const { position: at } = carryPose(taker.carry, step / taker.steps);
    const away = at.distanceTo(taker.carry.to);
    if (away > NEAR) break;
    near.unshift({ step, at, air: airAt(away) });
  }
  const depth = ({ step, at, air }: Glimpse, place: Vector3) => {
    const beside = taken.radius + taker.radius + air - Math.hypot(at.x - place.x, at.z - place.z);
    const above = at.y - place.y > taken.height + air;
    return Math.max(above ? 0 : beside, touched(step, place), 0);
  };

  let best: Sidestep & { score: number } = {
    carry: { from: home, to: home, lift: 0, scaleFrom: 1, pushed: [0, 0] },
    delay: 0,
    left: Infinity,
    leap: Infinity,
    score: Infinity,
  };
  for (const { side, room, cost } of ways) {
    if (cost >= best.score) break;
    const place = new Vector3();
    /** Où elle en est à chaque image : jamais en arrière. */
    const slides: number[] = [];
    let [slide, left] = [0, 0];
    for (const glimpse of near) {
      for (let nudge = 1; ; nudge += 1) {
        yield;
        const deep = depth(glimpse, place.copy(home).addScaledVector(side, slide));
        if (deep < NUDGE.none) break;
        if (slide >= room || nudge === NUDGE.most) {
          left += deep;
          break;
        }
        slide = Math.min(room, slide + Math.max(deep, NUDGE.least));
      }
      slides.push(slide);
      if (cost + COST.left * left >= best.score) break;
    }
    const leap = Math.max(...slides.map((one, index) => one - (slides[index - 1] ?? 0)));
    const score = cost + COST.left * left + COST.leap * Math.max(0, leap - COST.brisk);
    if (score < best.score) best = { ...pushedAlong(home, side, slides, near), left, leap, score };
  }
  const { carry, delay, left, leap } = best;
  return { carry, delay, left, leap };
}

/** Le trajet d'une pièce qui glisse ainsi d'une image à l'autre, et le pas où il commence. */
function pushedAlong(home: Vector3, side: Vector3, slides: readonly number[], near: readonly Glimpse[]): Pick<Sidestep, 'carry' | 'delay'> {
  const last = slides.at(-1) ?? 0;
  // La suite ne décroît jamais : une moyenne avec ce qui vient ne la remet pas dans ce qui la pousse.
  const eased = slides.map((_, index) => {
    const ahead = Array.from({ length: SOFT }, (__, more) => slides[index + more] ?? last);
    return ahead.reduce((sum, one) => sum + one, 0) / SOFT;
  });
  const still = Math.max(0, eased.findIndex((one) => one > 0) - 1);
  return {
    carry: {
      from: home,
      to: home.clone().addScaledVector(side, last),
      lift: 0,
      scaleFrom: 1,
      pushed: eased.slice(still).map((one) => (last > 0 ? one / last : 0)),
    },
    delay: near[still]?.step ?? 0,
  };
}
