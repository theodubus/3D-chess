import type { Mesh } from 'three';

/** Le ressort d'un coussin bien garni : sa hâte à reprendre sa forme, ce qui l'amortit, et de combien il peut la dépasser. */
const SPRING = { pace: 24, calm: 0.7, over: 1.05, step: 1 / 240 };

/** Ce que le fichier du décor dit d'un coussin. */
export interface Give {
  /** De combien il se regonfle, de 0 à 1, à intervalles réguliers d'un bout à l'autre de `span`. */
  ease: number[];
  /** Le penché du dos où il commence à le quitter, puis où il l'a quitté, en degrés. */
  span: number[];
}

/** De combien un coussin peut se regonfler sous un dos penché ainsi, sans le traverser : 1, tout à fait. */
export function roomFor(lean: number, { ease, span: [from = 0, to = 1] }: Give): number {
  const at = Math.min(Math.max((lean - from) / (to - from), 0), 1) * (ease.length - 1);
  const low = Math.floor(at);
  const [below = 1, above = below] = ease.slice(low, low + 2);
  return below + (at - low) * (above - below);
}

/**
 * Un coussin qui se creuse sous un dos : il cède aussitôt quand le dos revient, le suit quand il s'en va, et gonfle un
 * rien de trop avant de se poser. Sa forme libre est celle que vise sa maille, creusée au départ.
 */
export class Cushion {
  private full = 0;
  private speed = 0;

  constructor(
    private readonly mesh: Pick<Mesh, 'morphTargetInfluences'>,
    private readonly give: Give,
  ) {}

  /** Fait passer ce temps, en secondes, sous un dos penché ainsi, en degrés. */
  press(lean: number, seconds: number): void {
    const most = roomFor(lean, this.give);
    // Tant que le dos le touche, il ne va pas plus loin que lui.
    const top = most < 1 ? most : SPRING.over;
    for (let left = Math.min(seconds, 1); left > 1e-9; left -= SPRING.step) {
      const step = Math.min(left, SPRING.step);
      this.speed += (SPRING.pace * SPRING.pace * (most - this.full) - 2 * SPRING.calm * SPRING.pace * this.speed) * step;
      this.full += this.speed * step;
      if (this.full <= top) continue;
      this.full = top;
      this.speed = Math.min(this.speed, 0);
    }
    this.mesh.morphTargetInfluences = [this.full];
  }
}
