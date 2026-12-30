import { BufferGeometry, Float32BufferAttribute, type Object3D, Quaternion, Vector3 } from 'three';
import type { Barrier } from './grasp';
import { type Profile, depthAround, profileOf } from './profile';
import { type Frame, isSkinned } from './skeleton';

/** Une part du corps que mène un os : son contour, d'où il commence le long de l'os, et sa plus grande largeur. */
interface Part {
  bone: Object3D;
  foot: number;
  profile: Profile;
  widest: number;
}

// Chaque os du tronc, et ceux dont la peau fait un seul volume avec la sienne : les pectoraux suivent
// les clavicules, mais ils ferment la poitrine.
const PARTS = [
  ['hips', []],
  ['spine001', []],
  ['spine002', []],
  ['spine003', ['shoulderL', 'shoulderR']],
  ['neck', []],
  ['head', []],
] as const;
// Assez fin pour un buste, en mètres et en parts de tour.
const GRAIN = { slice: 0.01, sectors: 64 };
// Une main qui cherche son chemin mesure ici des milliers de points : ils se calculent sur place.
const seen = new Vector3();
const back = new Quaternion();

/** Le tronc et la tête d'un corps, tels qu'une main les rencontre : des volumes menés par leurs os. */
export class Trunk {
  private readonly parts: Part[];

  constructor(model: Object3D) {
    this.parts = PARTS.map(([name, others]) => partOf(model, name, others));
  }

  /** De combien ce point est enfoncé dans le tronc ou la tête, quand leurs os sont là, en mètres. */
  depthAt(at: Vector3, frames: ReadonlyMap<Object3D, Frame>): number {
    return Math.max(...this.barriers(frames).map(({ depth }) => depth(at)));
  }

  /** Vrai si cette boule touche peut-être le tronc ou la tête. */
  near(center: Vector3, radius: number, frames: ReadonlyMap<Object3D, Frame>): boolean {
    return this.barriers(frames).some((part) => part.near(center, radius));
  }

  /** Chaque part à elle seule, là où ces repères mettront ses os : la plupart sont loin d'une main. */
  barriers(frames: ReadonlyMap<Object3D, Frame>): Barrier[] {
    return this.parts.map(({ bone, foot, profile, widest }) => ({
      near: (center, radius) => {
        const { x, y, z } = seenFrom(bone, center, frames);
        return y - foot > -radius && y - foot < profile.height + radius && Math.hypot(x, z) < widest + radius;
      },
      depth: (at) => {
        const { x, y, z } = seenFrom(bone, at, frames);
        return depthAround(profile, x, y - foot, z);
      },
    }));
  }
}

/** Ce point, vu de cet os. */
function seenFrom(bone: Object3D, at: Vector3, frames: ReadonlyMap<Object3D, Frame>): Vector3 {
  const frame = frames.get(bone);
  return frame ? seen.copy(at).sub(frame.at).applyQuaternion(back.copy(frame.turn).conjugate()) : seen.setScalar(Infinity);
}

/** Le volume que ferment les triangles de la peau de ces os, vu du premier. */
function partOf(model: Object3D, name: string, others: readonly string[]): Part {
  const led = new Set([name, ...others].map((bone) => `DEF-${bone}`));
  const corners: Vector3[] = [];
  let found: Object3D | undefined;
  model.traverse((mesh) => {
    if (!isSkinned(mesh)) return;
    const { bones, boneInverses } = mesh.skeleton;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const place = bones.findIndex((bone) => bone.name === `DEF-${name}`);
    const inverse = boneInverses[place];
    if (!inverse || !position || !skinIndex || !skinWeight) return;
    found = bones[place];
    /** Vrai d'un point de la peau que mènent surtout ces os. */
    const mine = (vertex: number) => {
      let weight = 0;
      for (let slot = 0; slot < 4; slot += 1) {
        if (led.has(bones[skinIndex.getComponent(vertex, slot)]?.name ?? '')) weight += skinWeight.getComponent(vertex, slot);
      }
      return weight > 0.5;
    };
    const { index } = mesh.geometry;
    const count = index?.count ?? position.count;
    for (let first = 0; first < count; first += 3) {
      const triangle = [first, first + 1, first + 2].map((corner) => index?.getX(corner) ?? corner);
      // Un triangle à cheval sur deux parts est à celle qui en mène le plus : l'autre s'évaserait jusqu'à lui.
      if (triangle.filter(mine).length < 2) continue;
      corners.push(...triangle.map((vertex) => new Vector3().fromBufferAttribute(position, vertex).applyMatrix4(inverse)));
    }
  });
  if (!found) throw new Error(`os absent du modèle : ${name}`);
  const foot = Math.min(...corners.map(({ y }) => y));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners.flatMap(({ x, y, z }) => [x, y - foot, z]), 3));
  const widest = Math.max(...corners.map(({ x, z }) => Math.hypot(x, z)));
  return { bone: found, foot, profile: profileOf(geometry, GRAIN), widest };
}
