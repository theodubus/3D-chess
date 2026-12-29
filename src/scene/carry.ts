import { MathUtils, Vector3 } from 'three';
import { STEP_SECONDS } from '../game/steps';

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
}

// Une pièce qui apparaît le fait en cette part du geste, pendant qu'on la soulève.
const FADE = 0.3;
// De combien une pièce passe au-dessus de ce qu'elle survole, l'échiquier compris.
const CLEARANCE = 0.008;
// Le rythme d'une main : un temps pour saisir et poser, le reste au trajet.
const HANDLING_SECONDS = 0.35;
const SECONDS_PER_METRE = 1.4;
// La finesse avec laquelle un trajet se prépare, en mètres.
const SAMPLE = 0.001;
// La part du geste que peut prendre une montée ou une descente, de la plus douce,
// la moitié, à la plus raide.
const SHARES = Array.from({ length: 49 }, (_, index) => (50 - index) / 100);
const STEEPEST = 0.01;

function smooth(value: number): number {
  return MathUtils.smootherstep(value, 0, 1);
}

/** La durée du geste, en secondes : elle croît avec le chemin que fait la pièce. */
export function carrySeconds({ from, to, lift }: Carry): number {
  return HANDLING_SECONDS + SECONDS_PER_METRE * (from.distanceTo(to) + 2 * lift);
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

/**
 * Le trajet le plus bas et le plus doux qui ne touche rien. `topAt` dit jusqu'où
 * monte ce que la pièce toucherait à cet endroit. Elle suit un seul arc, et ne
 * monte ou ne descend plus vite que si une autre est tout près d'un des deux bouts.
 */
export function planCarry(from: Vector3, to: Vector3, topAt: (at: Vector3) => number): Carry {
  let lift = 0;
  const samples = Math.ceil(from.distanceTo(to) / SAMPLE);
  for (let sample = 0; sample <= samples; sample += 1) {
    const at = from.clone().lerp(to, sample / samples);
    lift = Math.max(lift, topAt(at) - at.y + CLEARANCE);
  }

  const arc: Carry = { from, to, lift, scaleFrom: 1 };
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
