import { MathUtils, type Vector3 } from 'three';
import { TABLE } from '../table';
import type { DecorPlan } from './plan';

const SIDES = ['base', 'west', 'north', 'east', 'south', 'nook', 'lamp'] as const;
/** Ce qui s'efface ensemble quand la caméra passe derrière ; `base`, le sol, reste toujours. */
export type Side = (typeof SIDES)[number];

/** De combien un côté s'efface ou revient en une seconde : 1, tout entier. */
const HASTE = 3.5;

/** Le côté de ce nom, dans une description ou dans un fichier de modèles. */
export function sideOf(name: unknown): Side {
  const side = SIDES.find((one) => one === name);
  if (!side) throw new Error(`côté inconnu : ${String(name)}`);
  return side;
}

/** Ce qui se voit d'ici sans cacher la table. */
export function seenFrom({ x, y, z }: Vector3, { room, walls, nook }: DecorPlan): Record<Side, boolean> {
  // Un mur s'efface dès que la caméra passe au-dessus de ce qu'il porte, et non en le traversant.
  const [inX, inZ] = [room.x - 0.02, room.z - 0.02];
  const away = Math.hypot(x, z);
  const far = nook ? Math.hypot(nook.x, nook.z) : 0;
  const toward = nook ? (x * nook.x + z * nook.z) / far : 0;
  return {
    base: true,
    west: x > walls.west - inX,
    east: x < inX - walls.east,
    north: z > walls.north - inZ,
    south: z < inZ - walls.south,
    // Le meuble d'angle ne gêne que d'où il est devant la table, ou tout contre.
    nook: toward < 0.8 * away || toward < 1.8,
    // Vue de haut, la suspension cacherait l'échiquier.
    lamp: Math.atan2(y - TABLE.height - 0.05, away) < 0.86 && away > 0.6,
  };
}

/** De combien se voit chaque côté, de 0 à 1 : sa matière lit ce nombre, et il change sans à-coup. */
export class Fades {
  readonly of = Object.fromEntries(SIDES.map((side) => [side, { value: 1 }])) as Record<Side, { value: number }>;

  /** Fait passer ce temps, en secondes, vers ce qui se voit maintenant. */
  follow(seen: Record<Side, boolean>, seconds: number): void {
    for (const side of SIDES) {
      const fade = this.of[side];
      fade.value = MathUtils.clamp(fade.value + (seen[side] ? 1 : -1) * seconds * HASTE, 0, 1);
    }
  }
}
