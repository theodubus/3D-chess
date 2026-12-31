// Refait `src/scene/assets/player.glb` depuis le modèle de Quaternius et les mains de WebXR : `node scripts/models/player.ts
// AnimationLibrary_Godot_Standard.glb generic-hand/`. Garde la maille, le squelette et une pose assise, à la taille voulue,
// et donne aux mains les proportions et la paume d'une vraie (`hand.ts`, `palm.ts`) ; jette les animations et les textures.
// D'où viennent les sources, et leurs licences : `ASSETS.md`.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';
import { Matrix4, Vector3 } from 'three';
import { type Glb, GlbWriter, found, readGlb } from './glb.ts';
import { placedBone, resized, widened } from './hand.ts';
import { volumeOf, withPalms } from './palm.ts';
import { Rig, type Vertex } from './rig.ts';

const SOURCES = {
  body: '1b7bf67866360665426bb99e4c71bd619f19b408453c24e30f0c3071601eee5c',
  'left.glb': 'bc67783144944ea1cda54d9247885825ea5fb9d4651469fe7d00be517a5c2b87',
  'right.glb': '291790c14f7f88a7f9bd35330c47392ed8e8d395ae6728f4bb7089f1bc1f2b96',
};
const ANIMATION = 'Sitting_Idle_Loop';
/** Le modèle fait 1,83 mètre debout, et ses mains couvriraient l'échiquier. */
const SCALE = 0.92;

const [, , body, hands] = argv;
if (!body || !hands) throw new Error('usage : node scripts/models/player.ts <AnimationLibrary_Godot_Standard.glb> <generic-hand>');
const ASSETS = new URL('../../src/scene/assets/', import.meta.url);

/** Lit ce fichier, et refuse tout autre que celui d'où le modèle a été fait. */
function readSource(path: string, expected: string): Glb {
  const file = readFileSync(path);
  const hash = createHash('sha256').update(file).digest('hex');
  if (hash !== expected) throw new Error(`${path} n'est pas le fichier attendu : son empreinte est ${hash}`);
  return readGlb(file);
}
const { model, rowsOf } = readSource(body, SOURCES.body);

// La pose : la première image de l'animation, à la place de la pose de repos des os.
const animation = found(model.animations.find(({ name }) => name === ANIMATION), ANIMATION);
for (const { sampler, target } of animation.channels) {
  const { output, interpolation } = found(animation.samplers[sampler], 'échantillons');
  const row = rowsOf(output)[interpolation === 'CUBICSPLINE' ? 1 : 0];
  found(model.nodes[target.node], 'os animé')[target.path] = found(row, 'première image');
}
const rounded = (value: number, digits: number) => Number(value.toFixed(digits));
for (const node of model.nodes) {
  // Les échelles ne s'écartent de 1 que par le bruit des nombres : sans elles, un os garde
  // exactement sa longueur.
  if (node.scale?.some((value) => Math.abs(value - 1) > 1e-3)) throw new Error(`${node.name} : échelle`);
  delete node.scale;
  // Un os suit son axe au micromètre près : le bruit des nombres l'en écartait de moins.
  if (node.translation) {
    const translation = new Vector3().fromArray(node.translation).multiplyScalar(SCALE);
    node.translation = placedBone(node.name.replace('DEF-', ''), translation).toArray().map((value) => rounded(value, 6));
  }
  if (node.rotation) node.rotation = node.rotation.map((value) => rounded(value, 7));
}

/** Quatre poids de somme 255 : ce que perd l'arrondi revient au plus lourd. */
function weightBytes(weights: number[]): number[] {
  const sum = weights.reduce((total, weight) => total + weight, 0);
  const bytes = weights.map((weight) => Math.round((weight / sum) * 255));
  const lost = 255 - bytes.reduce((total, weight) => total + weight, 0);
  const heaviest = bytes.indexOf(Math.max(...bytes));
  return bytes.map((weight, index) => (index === heaviest ? weight + lost : weight));
}

// Les os là où la peau leur est liée. Réduire un corps, c'est les rapprocher : leur orientation ne change pas.
const skin = found(model.skins[0], 'squelette');
const modelRig = new Rig(
  skin.joints.map((joint) => found(model.nodes[joint], 'os').name.replace('DEF-', '')),
  rowsOf(skin.inverseBindMatrices).map((row) => {
    const inward = new Matrix4().fromArray(row);
    return inward.setPosition(new Vector3().setFromMatrixPosition(inward).multiplyScalar(SCALE));
  }),
);
const widen = widened(modelRig);
const { rig, skin: resize } = resized(modelRig);
const volumes = {
  L: volumeOf(readSource(join(hands, 'left.glb'), SOURCES['left.glb']), rig, 'L'),
  R: volumeOf(readSource(join(hands, 'right.glb'), SOURCES['right.glb']), rig, 'R'),
};

/** Un sommet comme le fichier l'écrit. */
interface Written {
  at: number[];
  normal: number[];
  joint: number[];
  weight: number[];
}

/** Au seizième de millimètre, un nombre se compresse mieux. */
function written({ at, normal, shares }: Vertex): Written {
  const led = [...shares].filter(([, share]) => share > 0).sort(([, one], [, other]) => other - one).slice(0, 4);
  const weight = weightBytes([0, 1, 2, 3].map((slot) => led[slot]?.[1] ?? 0));
  return {
    at: at.toArray().map((value) => Math.round(value * 16384) / 16384),
    normal: normal.toArray().map((value) => Math.round(value * 127)),
    joint: weight.map((share, slot) => (share ? (led[slot]?.[0] ?? 0) : 0)),
    weight,
  };
}

const writer = new GlbWriter();
const VERTEX = { target: 34962 };
const meshes = model.meshes.map(({ name, primitives }) => ({
  name,
  primitives: primitives.map(({ attributes, indices, material }) => {
    const rows = (attribute: string) => rowsOf(found(attributes[attribute], attribute));
    const [normals, joints, weights] = [rows('NORMAL'), rows('JOINTS_0'), rows('WEIGHTS_0')];
    const own = rows('POSITION').map((position, index) => {
      const shares = new Map<number, number>();
      found(weights[index], 'poids').forEach((share, slot) => {
        const bone = found(joints[index]?.[slot], 'os');
        if (share > 0) shares.set(bone, (shares.get(bone) ?? 0) + share);
      });
      const at = new Vector3().fromArray(position).multiplyScalar(SCALE);
      return resize(widen({ at, normal: new Vector3().fromArray(found(normals[index], 'normale')), shares }));
    });
    const corners = rowsOf(indices).flat();
    const shell = found(model.materials[material], 'matière').name === 'M_Main';
    const all = shell ? withPalms(own, corners, rig, volumes) : { vertices: own, corners };

    // Sans texture, les sommets que seules leurs coordonnées de texture séparaient se confondent, et ceux d'avant la paume
    // neuve ne servent plus.
    const known = new Map<string, number>();
    const kept: Written[] = [];
    const triangles = all.corners.map((corner) => {
      const vertex = written(found(all.vertices[corner], 'sommet'));
      const key = JSON.stringify(vertex);
      const rank = known.get(key) ?? kept.push(vertex) - 1;
      known.set(key, rank);
      return rank;
    });
    const count = kept.length;
    const column = (axis: number) => kept.map(({ at }) => at[axis] ?? 0);
    const corner = (pick: (...values: number[]) => number) => [0, 1, 2].map((axis) => pick(...column(axis)));
    return {
      material,
      attributes: {
        POSITION: writer.add(
          new Float32Array(kept.flatMap(({ at }) => at)),
          { componentType: 5126, count, type: 'VEC3', min: corner(Math.min), max: corner(Math.max) },
          VERTEX,
        ),
        NORMAL: writer.add(
          new Int8Array(kept.flatMap(({ normal }) => [...normal, 0])),
          { componentType: 5120, normalized: true, count, type: 'VEC3' },
          { ...VERTEX, byteStride: 4 },
        ),
        JOINTS_0: writer.add(
          new Uint8Array(kept.flatMap(({ joint }) => joint)),
          { componentType: 5121, count, type: 'VEC4' },
          VERTEX,
        ),
        WEIGHTS_0: writer.add(
          new Uint8Array(kept.flatMap(({ weight }) => weight)),
          { componentType: 5121, normalized: true, count, type: 'VEC4' },
          VERTEX,
        ),
      },
      indices: writer.add(
        new Uint16Array(triangles),
        { componentType: 5123, count: triangles.length, type: 'SCALAR' },
        { target: 34963 },
      ),
    };
  }),
}));
const inverseBindMatrices = writer.add(new Float32Array(rig.inward.flatMap((matrix) => matrix.toArray())), {
  componentType: 5126,
  count: rig.inward.length,
  type: 'MAT4',
});

const out = new URL('player.glb', ASSETS);
const file = writer.file({
  asset: {
    version: '2.0',
    generator: 'scripts/models/player.ts',
    // Le volume des paumes vient d'un modèle sous licence MIT, dont le texte suit toute copie.
    copyright: readFileSync(new URL('player-license.txt', ASSETS), 'utf8'),
  },
  extensionsUsed: ['KHR_mesh_quantization'],
  extensionsRequired: ['KHR_mesh_quantization'],
  scene: model.scene,
  scenes: model.scenes,
  nodes: model.nodes,
  skins: [{ ...skin, inverseBindMatrices }],
  materials: model.materials,
  meshes,
});
writeFileSync(out, file);
console.log(`${fileURLToPath(out)} : ${String(file.length)} octets, ${createHash('sha256').update(file).digest('hex')}`);
