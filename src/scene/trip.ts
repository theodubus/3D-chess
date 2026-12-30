import { MathUtils } from 'three';
import { STEP_SECONDS } from '../game/steps';
import type { HandPosture } from './arm';
import { between } from './grasp';
import { type Search, finish } from './search';

/** Une main qui va d'une posture à une autre, en tant de pas. */
export interface Trip {
  from: HandPosture;
  to: HandPosture;
  /** De combien elle s'écarte de la ligne droite, en mètres : vers le haut, et vers soi. */
  high: number;
  aside: number;
  /** Le pas où elle en est ; négatif tant qu'elle attend de partir. */
  step: number;
  steps: number;
}

/**
 * Ce que traverse la main dans cette posture, dans tant de pas : la somme des enfoncements de sa peau. Passé
 * `enough`, le reste ne se compte plus.
 */
export type Touched = (hand: HandPosture, after: number, enough: number) => number;

// Le temps d'aller chercher une pièce et de revenir : un départ, puis tant par mètre.
const PACE = { least: 0.28, perMetre: 0.8 };
// De combien la main s'écarte de la ligne droite, en mètres : vers le haut, et vers soi ou vers l'avant. Et
// combien de temps elle attend de partir, en secondes.
const HIGHS = Array.from({ length: 14 }, (_, index) => 0.01 + 0.015 * index);
const ASIDES = [0, 0.03, -0.03, 0.06, -0.06, 0.1, -0.1];
const WAITS = [0, 0.12, 0.24, 0.4, 0.6];
// Attendre une seconde gêne autant que passer vingt centimètres plus haut.
const PATIENCE = 0.2;
// De combien une main avance, en mètres, entre deux endroits de son trajet où l'on regarde si elle touche
// quelque chose : moins que l'épaisseur d'un doigt.
const STRIDE = 0.008;
// La plus grande part d'un trajet qu'on laisse passer sans regarder.
const OFTEN = 0.025;
// Les parts du début et de la fin d'un trajet où la main est encore, ou déjà, contre une pièce.
const NEAR_END = 0.12;

/** Un détour, et ce qu'il coûte, en mètres de plus au-dessus de la ligne droite. */
interface Way {
  high: number;
  aside: number;
  wait: number;
  cost: number;
}

/** Les façons d'aller d'une posture à une autre, de la plus simple à la moins. */
const WAYS: readonly Way[] = HIGHS.flatMap((high) =>
  ASIDES.flatMap((aside) => WAITS.map((wait) => ({ high, aside, wait, cost: high + Math.abs(aside) + PATIENCE * wait }))),
).sort((one, other) => one.cost - other.cost);

/** En combien de pas une main va d'une posture à l'autre, avec ce détour. */
export function stepsOf(from: HandPosture, to: HandPosture, detour: number): number {
  return Math.ceil((PACE.least + PACE.perMetre * (from.grip.distanceTo(to.grip) + detour)) / STEP_SECONDS);
}

/** La part du chemin faite à cette part du trajet : la main part et arrive en douceur. */
function advance(share: number): number {
  return MathUtils.smootherstep(share, 0.08, 0.92);
}

/** Où en sera la main dans tant de pas : elle monte d'abord, avance, puis descend. */
export function handOf({ from, to, high, aside, step, steps }: Trip, after = 0): HandPosture {
  const share = Math.max(0, (step + after) / steps);
  if (share >= 1) return to;
  const hand = between(from, to, advance(share));
  const away = MathUtils.smoothstep(share, 0, 0.45) * (1 - MathUtils.smoothstep(share, 0.55, 1));
  hand.grip.y += high * away;
  hand.grip.z += aside * away;
  // Les doigts s'écartent en partant, et se ferment à la fin.
  const opened = MathUtils.lerp(from.open, 1, MathUtils.smoothstep(share, 0, 0.12));
  hand.open = MathUtils.lerp(opened, to.open, MathUtils.smoothstep(share, 0.8, 1));
  return hand;
}

/**
 * Les parts d'un trajet où regarder : à chaque pas de la main en ligne droite, et assez souvent partout pour
 * voir ses détours, et ses doigts qui s'ouvrent et se ferment.
 */
function sharesOf(length: number): number[] {
  const strides = Math.ceil(length / STRIDE);
  const shares: number[] = [];
  let [last, stride] = [0, 1];
  for (let share = 0.004; share < 0.996; share += 0.004) {
    const strode = advance(share) * strides >= stride;
    if (!strode && share - last < OFTEN) continue;
    shares.push(share);
    last = share;
    stride = Math.floor(advance(share) * strides) + 1;
  }
  return shares;
}

/** Les mêmes, un sur huit d'abord, puis un sur quatre, un sur deux, et le reste. */
function sparsely(shares: readonly number[]): number[] {
  const levels = [8, 4, 2, 1].map((every) => shares.filter((_, index) => index % every === 0));
  return [...new Set(levels.flat())];
}

/** De quoi regarder un trajet entre ces deux postures : où, ce qu'il y touche, et s'il ne touche rien en route. */
function watch(from: HandPosture, to: HandPosture, touched: Touched) {
  // De loin en loin d'abord, puis entre deux : ce qui arrête un trajet se voit plus tôt. Ce qui en arrête un
  // arrête souvent le suivant au même endroit : on y regarde alors en premier.
  const shares = sparsely(sharesOf(from.grip.distanceTo(to.grip)));
  const at = (trip: Trip, share: number, enough: number) => {
    const after = share * trip.steps - trip.step;
    return touched(handOf(trip, after), after, enough);
  };
  let ends: { start: number; end: number } | undefined;
  const clear = function* (trip: Trip): Search<boolean> {
    // Une main serrée entre deux pièces les frôle déjà au départ, ou à l'arrivée : le trajet n'y peut rien.
    const { start, end } = (ends ??= { start: at(trip, 0, Infinity), end: at(trip, 1, Infinity) });
    for (const [index, share] of shares.entries()) {
      yield;
      const allowed = share < NEAR_END ? start : share > 1 - NEAR_END ? end : 0;
      if (at(trip, share, allowed) <= allowed) continue;
      shares.unshift(...shares.splice(index, 1));
      return false;
    }
    return true;
  };
  return { shares, at, clear };
}

/** Vrai si ce trajet, tel qu'il est lancé, ne touche rien en route. */
export function isClear(trip: Trip, touched: Touched): boolean {
  return finish(checkTrip(trip, touched));
}

/** La même chose, un essai à la fois. */
export function checkTrip(trip: Trip, touched: Touched): Search<boolean> {
  return watch(trip.from, trip.to, touched).clear(trip);
}

/**
 * Ce qu'on demande à un trajet : d'attendre au moins `least` pas ; de passer d'ordinaire `ahead` mètres plus en
 * avant que la ligne droite ; `waits`, qu'attendre un peu peut aider, d'autres mains bougent.
 */
interface Wish {
  least?: number;
  ahead?: number;
  waits?: boolean;
}

/**
 * Le trajet le plus simple qui ne touche rien, au plus bas et au plus tôt, mais pas avant `least` pas ; sinon,
 * celui qui touche le moins.
 */
export function planTrip(from: HandPosture, to: HandPosture, touched: Touched, wish?: Wish): Trip {
  return finish(seekTrip(from, to, touched, wish));
}

/** La même chose, un essai à la fois. */
export function* seekTrip(
  from: HandPosture,
  to: HandPosture,
  touched: Touched,
  { least = 0, ahead = 0, waits = false }: Wish = {},
): Search<Trip> {
  const { shares, at, clear } = watch(from, to, touched);
  const launch = ({ high, aside: more, wait }: Omit<Way, 'cost'>): Trip => {
    const aside = more - ahead;
    const steps = stepsOf(from, to, high + Math.abs(aside));
    return { from, to, high, aside, step: 0 - Math.round(least + wait / STEP_SECONDS), steps };
  };
  let best = { trip: launch({ high: 0, aside: 0, wait: 0 }), sum: Infinity };
  const prompt = WAYS.filter(({ wait }) => wait === 0);
  for (const way of waits ? WAYS : prompt) {
    const trip = launch(way);
    if (yield* clear(trip)) return trip;
  }
  // Rien ne passe : le moins mauvais, sans attendre.
  for (const way of prompt) {
    const trip = launch(way);
    let sum = 0;
    for (const share of shares) {
      if (sum >= best.sum) break;
      yield;
      sum += at(trip, share, best.sum - sum);
    }
    if (sum < best.sum) best = { trip, sum };
  }
  return best.trip;
}
