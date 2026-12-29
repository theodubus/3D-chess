import { MathUtils, Vector3 } from 'three';

/** Une pièce portée d'un point à un autre, dans le repère de l'échiquier. */
export interface Carry {
  from: Vector3;
  to: Vector3;
  /** De combien la pièce s'élève au-dessus de la ligne qui joint les deux points. */
  lift: number;
  /** Sa taille au départ et à l'arrivée : 0 pour une pièce qui apparaît ou disparaît. */
  scaleFrom: number;
  scaleTo: number;
}

// La pièce monte et descend en RISE du temps ; elle avance entre-temps, et
// commence un peu avant la fin de la montée pour arrondir le coin.
const RISE = 0.3;
const TRAVEL_START = 0.2;
// Un long trajet se bombe davantage ; en part de sa longueur.
const ARCH = 0.08;
// Le rythme d'une main : un temps pour saisir et poser, le reste au trajet.
const HANDLING_SECONDS = 0.35;
const SECONDS_PER_METRE = 1.4;

function smooth(value: number): number {
  return MathUtils.smoothstep(value, 0, 1);
}

/** La durée du geste, en secondes : elle croît avec le chemin que fait la pièce. */
export function carrySeconds({ from, to, lift }: Carry): number {
  return HANDLING_SECONDS + SECONDS_PER_METRE * (from.distanceTo(to) + 2 * lift);
}

/** Où est la pièce, et sa taille, à cette part du geste, de 0 à 1. */
export function carryPose(carry: Carry, progress: number): { position: Vector3; scale: number } {
  const { from, to, lift, scaleFrom, scaleTo } = carry;
  const travelled = smooth((progress - TRAVEL_START) / (1 - 2 * TRAVEL_START));
  const raised = smooth(Math.min(progress, 1 - progress) / RISE);

  // Écrite ainsi, et non par `lerp`, la pièce finit exactement au centre de sa case.
  const position = from
    .clone()
    .multiplyScalar(1 - travelled)
    .addScaledVector(to, travelled);
  position.y += lift * raised + ARCH * from.distanceTo(to) * 4 * travelled * (1 - travelled);

  // Une pièce apparaît pendant qu'on la soulève, et disparaît pendant qu'on la pose.
  const appeared = smooth(progress / RISE);
  const vanished = smooth((progress - (1 - RISE)) / RISE);
  const scale = scaleFrom + (1 - scaleFrom) * appeared + (scaleTo - 1) * vanished;
  return { position, scale };
}
