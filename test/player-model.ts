import { readFileSync } from 'node:fs';
import { MathUtils, Matrix4, type Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { isSkinned } from '../src/scene/skeleton';

/** Lit le modèle des joueurs dans le dépôt, comme la page le lit en ligne. */
export async function loadPlayerModel(): Promise<Object3D> {
  const file = readFileSync('src/scene/assets/player.glb');
  const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const { scene } = await new GLTFLoader().parseAsync(bytes, '');
  return scene;
}

/** Les os déjà cherchés dans chaque corps : une partie entière en lit des centaines de milliers. */
const found = new WeakMap<Object3D, Map<string, Object3D>>();

/** L'os de ce nom ; `body.updateWorldMatrix(true, true)` le met à jour avec tous les autres. */
export function boneOf(body: Object3D, name: string): Object3D {
  const bones = found.get(body) ?? new Map<string, Object3D>();
  found.set(body, bones);
  const bone = bones.get(name) ?? body.getObjectByName(`DEF-${name}`);
  if (!bone) throw new Error(`os absent : ${name}`);
  bones.set(name, bone);
  return bone;
}

/** Où three.js place cet os : la mesure ne passe pas par les calculs du corps. */
export function boneAt(body: Object3D, name: string): Vector3 {
  return boneOf(body, name).getWorldPosition(new Vector3());
}

/** L'angle entre cet avant-bras et sa main, en degrés, là où three.js les place : 0 pour un poignet droit. */
export function wristAt(body: Object3D, side: 'right' | 'left'): number {
  // Dans ce modèle, un os va le long de son axe y.
  const [fore, hand] = ['forearm', 'hand'].map((name) => {
    const bone = boneOf(body, `${name}${side === 'right' ? 'R' : 'L'}`);
    bone.updateWorldMatrix(true, false);
    return new Vector3().setFromMatrixColumn(bone.matrixWorld, 1);
  });
  return MathUtils.radToDeg(fore?.angleTo(hand ?? fore) ?? NaN);
}

/** Montre chaque point de la peau, là où three.js le dessine, avec l'os qui le mène le plus. */
export function seeSkin(body: Object3D, seen: (at: Vector3, bone: string) => void): void {
  body.updateMatrixWorld(true);
  const at = new Vector3();
  body.traverse((part) => {
    if (!isSkinned(part)) return;
    const { position, skinIndex, skinWeight } = part.geometry.attributes;
    if (!position || !skinIndex || !skinWeight) throw new Error('maille sans squelette');
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const weights = [0, 1, 2, 3].map((slot) => skinWeight.getComponent(vertex, slot));
      const heaviest = weights.indexOf(Math.max(...weights));
      const bone = part.skeleton.bones[skinIndex.getComponent(vertex, heaviest)];
      part.getVertexPosition(vertex, at).applyMatrix4(part.matrixWorld);
      seen(at, bone?.name.replace('DEF-', '') ?? '');
    }
  });
}

/** Un morceau de la peau séparé des autres : sa matière, et ses points dans la pose où le modèle est lié à ses os. */
export interface Piece {
  material: string;
  points: Vector3[];
}

/** Les morceaux séparés de la peau : les coques claires du corps, et les boules brunes de ses articulations. */
export function piecesOf(body: Object3D): Piece[] {
  const pieces: Piece[] = [];
  body.traverse((part) => {
    if (!isSkinned(part)) return;
    const { position } = part.geometry.attributes;
    const { index } = part.geometry;
    if (!position || !index || Array.isArray(part.material)) throw new Error('maille sans triangles');
    // Deux sommets au même endroit n'en font qu'un : seule leur normale les sépare.
    const points = Array.from({ length: position.count }, (_, vertex) => new Vector3().fromBufferAttribute(position, vertex));
    const first = new Map<string, number>();
    const leader = points.map((point, vertex) => {
      const key = point.toArray().join();
      if (!first.has(key)) first.set(key, vertex);
      return first.get(key) ?? vertex;
    });
    const lead = (vertex: number): number => {
      let at = vertex;
      while (leader[at] !== at) at = leader[at] ?? at;
      return at;
    };
    for (let corner = 0; corner < index.count; corner += 3) {
      const [one, two, three] = [0, 1, 2].map((rank) => lead(index.getX(corner + rank))) as [number, number, number];
      leader[two] = one;
      leader[lead(three)] = one;
    }
    const groups = new Map<number, Vector3[]>();
    points.forEach((point, vertex) => {
      const group = groups.get(lead(vertex)) ?? [];
      groups.set(lead(vertex), group);
      group.push(point);
    });
    for (const group of groups.values()) pieces.push({ material: part.material.name, points: group });
  });
  return pieces;
}

/** Le passage de la pose où le modèle est lié à ses os vers cet os : il part de l'origine, et suit son axe y. */
export function boundInverse(body: Object3D, name: string): Matrix4 {
  let inverse: Matrix4 | undefined;
  body.traverse((part) => {
    if (isSkinned(part)) inverse ??= part.skeleton.boneInverses[part.skeleton.bones.findIndex((bone) => bone.name === `DEF-${name}`)];
  });
  if (!inverse) throw new Error(`os hors du squelette : ${name}`);
  return inverse;
}
