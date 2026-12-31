import { Matrix4, Object3D, Quaternion, SkinnedMesh, Vector3 } from 'three';
import type { Limb } from './limb';

/** Où est un os et comment il est tourné, vu du joueur. */
export interface Frame {
  at: Vector3;
  turn: Quaternion;
}

const Y = new Vector3(0, 1, 0);

/** Une rotation de tant de radians autour de cet axe. */
export function around(axis: Vector3, radians: number): Quaternion {
  return new Quaternion().setFromAxisAngle(axis, radians);
}

/** Le repère d'un os, d'après celui de son parent. */
export function frameOf(bone: Object3D, { at, turn }: Frame): Frame {
  return {
    at: bone.position.clone().applyQuaternion(turn).add(at),
    turn: turn.clone().multiply(bone.quaternion),
  };
}

/** Un repère vu d'un autre, qui est lui-même dans un troisième. */
export function placed(inner: Frame, outer: Frame): Frame {
  return {
    at: inner.at.clone().applyQuaternion(outer.turn).add(outer.at),
    turn: outer.turn.clone().multiply(inner.turn),
  };
}

/** Tourne un os, sans le déplacer, jusqu'à cette orientation vue du joueur. */
export function turnBone(bone: Object3D, parent: Frame, turn: Quaternion): Frame {
  bone.quaternion.copy(parent.turn).invert().multiply(turn);
  return frameOf(bone, parent);
}

/** Tourne un os au plus court, sans le tordre, pour que son axe suive `along`. */
export function swing(rest: Quaternion, along: Vector3): Quaternion {
  const from = Y.clone().applyQuaternion(rest);
  return new Quaternion().setFromUnitVectors(from, along.clone().normalize()).multiply(rest);
}

/** L'axe d'un coude : les os de ce squelette suivent leur y, et se plient autour de leur x. */
export function hingeOf({ root, joint, end }: Limb): Vector3 {
  return joint.clone().sub(root).cross(end.clone().sub(joint)).normalize();
}

/** L'orientation d'un os couché de `from` vers `to`, qui se plie autour de `hinge`. */
export function laid(from: Vector3, to: Vector3, hinge: Vector3): Quaternion {
  const along = to.clone().sub(from).normalize();
  const front = hinge.clone().cross(along).normalize();
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(along.clone().cross(front), along, front),
  );
}

/** Vrai d'une maille que mène un squelette. */
export function isSkinned(part: Object3D): part is SkinnedMesh {
  return part instanceof SkinnedMesh;
}

/** Comment chaque os est tourné dans son parent quand la maille n'est pas déformée. */
export function boundTurns({ skeleton }: SkinnedMesh): Map<string, Quaternion> {
  const bound = new Map<string, Quaternion>();
  const world = new Map<Object3D, Quaternion>();
  skeleton.bones.forEach((bone, index) => {
    const inverse = skeleton.boneInverses[index];
    if (inverse) world.set(bone, new Quaternion().setFromRotationMatrix(inverse.clone().invert()));
  });
  for (const [bone, turn] of world) {
    const parent = bone.parent && world.get(bone.parent);
    // Lues sur des matrices arrondies, elles ne sont pas tout à fait unitaires : le bras viserait alors un rien à côté.
    if (parent) bound.set(bone.name, parent.clone().invert().multiply(turn).normalize());
  }
  return bound;
}

// Le côté des cubes où la peau ne garde qu'un point, le plus loin de l'os.
const GRAIN = 0.012;

/** Des points de la peau que mène chaque os, vus de lui : assez pour sentir ce qu'elle touche. */
export function readSkin(model: Object3D): Map<Object3D, Vector3[]> {
  const kept = new Map<Object3D, Map<string, Vector3>>();
  model.traverse((part) => {
    if (!isSkinned(part)) return;
    const { position, skinIndex, skinWeight } = part.geometry.attributes;
    if (!position || !skinIndex || !skinWeight) return;
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      for (let slot = 0; slot < 4; slot += 1) {
        if (skinWeight.getComponent(vertex, slot) < 0.5) continue;
        const index = skinIndex.getComponent(vertex, slot);
        const bone = part.skeleton.bones[index];
        const inverse = part.skeleton.boneInverses[index];
        if (!bone || !inverse) continue;
        const at = new Vector3().fromBufferAttribute(position, vertex).applyMatrix4(inverse);
        const cube = at.toArray().map((value) => Math.floor(value / GRAIN)).join();
        const cubes = kept.get(bone) ?? new Map<string, Vector3>();
        const last = cubes.get(cube);
        if (!last || Math.hypot(last.x, last.z) < Math.hypot(at.x, at.z)) cubes.set(cube, at);
        kept.set(bone, cubes);
      }
    }
  });
  return new Map([...kept].map(([bone, cubes]) => [bone, [...cubes.values()]]));
}

/**
 * Ajoute et rend le bout des doigts, à `pulp` de la fin : le squelette s'arrête à leur dernière
 * articulation, et la suite se lit sur la peau.
 */
export function addFingertips(skin: ReadonlyMap<Object3D, Vector3[]>, pulp: number): Object3D[] {
  const tips: Object3D[] = [];
  for (const [bone, points] of skin) {
    if (!/^DEF-(f_\w+|thumb)03[LR]$/.test(bone.name)) continue;
    const tip = new Object3D();
    tip.name = `${bone.name}-tip`;
    tip.position.y = Math.max(...points.map(({ y }) => y)) - pulp;
    bone.add(tip);
    tips.push(tip);
  }
  return tips;
}
