/** De combien un balancier s'écarte de chaque côté, en radians : sa lentille s'arrête avant les montants. */
const SWING = 0.049;
const TURN = 2 * Math.PI;

/** Ce qui tourne dans une horloge, autour de son axe, droit vers la pièce. */
export type Hand = 'pendulum' | 'hours' | 'minutes';

/**
 * De combien tourne chaque pièce d'une horloge de parquet, en radians. Elle est à l'heure de qui la regarde ; son
 * balancier, long d'un mètre, met une seconde pour aller et une pour revenir. L'aiguille des minutes avance sans à-coup.
 */
export function handsAt(now: Date, time: number): Record<Hand, number> {
  const minutes = now.getMinutes() + now.getSeconds() / 60;
  const hours = (now.getHours() % 12) + minutes / 60;
  return {
    pendulum: SWING * Math.sin(Math.PI * time),
    minutes: (minutes / 60) * TURN,
    hours: (hours / 12) * TURN,
  };
}
