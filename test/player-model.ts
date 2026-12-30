import { readFileSync } from 'node:fs';
import { MathUtils, type Object3D, Vector3 } from 'three';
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
