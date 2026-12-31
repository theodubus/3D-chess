import { Matrix4, Vector3 } from 'three';
import { MARKS, Rig, type Vertex } from './rig.ts';

/** Où naît chaque doigt, vu de sa main, en mètres : vers les doigts, puis vers le pouce. */
const BASES = { thumb: [0.03, 0.03], f_index: [0.11, 0.028], f_middle: [0.112, 0.005], f_ring: [0.11, -0.016], f_pinky: [0.1, -0.038] };
export const BONE = 0.04;

/** Deux mains toutes simples, pour les essais : chaque doigt est droit, et ses os font quatre centimètres. */
export function madeUpRig(): Rig {
  const at = new Map<string, Vector3>();
  for (const mark of MARKS) {
    const wrist = new Vector3(mark === 'R' ? -0.5 : 0.5, 0, 0);
    at.set(`hand.${mark}`, wrist);
    for (const [finger, [ahead = 0, toThumb = 0]] of Object.entries(BASES)) {
      for (const rank of [1, 2, 3]) at.set(`${finger}.0${String(rank)}.${mark}`, wrist.clone().add(new Vector3(0, ahead + (rank - 1) * BONE, toThumb)));
    }
  }
  return new Rig([...at.keys(), 'spine'], [...at.values(), new Vector3()].map((from) => new Matrix4().setPosition(from.clone().negate())));
}

/** Un sommet que mènent ces os, posé là, vu du premier. */
export function vertexOn(rig: Rig, shares: Record<string, number>, seen: Vector3, normal = new Vector3(1, 0, 0)): Vertex {
  const [first = ''] = Object.keys(shares);
  return {
    at: seen.clone().applyMatrix4(rig.outwardOf(first)),
    normal,
    shares: new Map(Object.entries(shares).map(([bone, share]) => [rig.rank(bone), share])),
  };
}
