import { Matrix4, Vector3 } from 'three';
import { found } from './glb.ts';

/** Une main : sa marque dans le nom de ses os. */
export type Mark = 'L' | 'R';
export const MARKS = ['L', 'R'] as const;

/** Un sommet de la peau, là où elle est liée aux os ; `shares` dit quelle part de lui mène chacun, de somme 1. */
export interface Vertex {
  at: Vector3;
  normal: Vector3;
  shares: ReadonlyMap<number, number>;
}

/**
 * Les os là où la peau leur est liée, en mètres : chacun part de son origine, et suit son y. `inward` va du corps à l'os,
 * `outward` en revient. Vu d'une main, y va vers les doigts, z vers le pouce, et x vers le dos à droite, vers la paume à
 * gauche ; vu d'un doigt, z va vers la pulpe.
 */
export class Rig {
  readonly names: readonly string[];
  readonly inward: readonly Matrix4[];
  readonly outward: readonly Matrix4[];

  constructor(names: readonly string[], inward: readonly Matrix4[]) {
    this.names = names;
    this.inward = inward;
    this.outward = inward.map((matrix) => matrix.clone().invert());
  }

  rank(name: string): number {
    const rank = this.names.indexOf(name);
    if (rank < 0) throw new Error(`absent du modèle : ${name}`);
    return rank;
  }

  inwardOf(name: string): Matrix4 {
    return found(this.inward[this.rank(name)], name);
  }

  outwardOf(name: string): Matrix4 {
    return found(this.outward[this.rank(name)], name);
  }

  /** Où part cet os, vu d'un autre. */
  seen(name: string, from: string): Vector3 {
    return new Vector3().setFromMatrixPosition(this.outwardOf(name)).applyMatrix4(this.inwardOf(from));
  }
}
