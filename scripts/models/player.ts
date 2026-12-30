// Refait `src/scene/assets/player.glb` depuis le modèle de Quaternius : `node scripts/models/player.ts
// AnimationLibrary_Godot_Standard.glb`. Garde la maille, le squelette et une pose assise, à la
// taille voulue ; jette les animations et les textures. D'où vient la source : `ASSETS.md`.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';

const SOURCE = '1b7bf67866360665426bb99e4c71bd619f19b408453c24e30f0c3071601eee5c';
const ANIMATION = 'Sitting_Idle_Loop';
/** Le modèle fait 1,83 mètre debout, et ses mains couvriraient l'échiquier. */
const SCALE = 0.92;

type Matrix = [
  number, number, number, number, number, number, number, number,
  number, number, number, number, number, number, number, number,
];
interface Accessor {
  bufferView: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: string;
  normalized?: boolean;
  min?: number[];
  max?: number[];
}
interface View {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  target?: number;
}
interface Node {
  name: string;
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}
interface Model {
  scene: number;
  scenes: unknown[];
  nodes: Node[];
  skins: { inverseBindMatrices: number }[];
  materials: unknown[];
  meshes: {
    name: string;
    primitives: { attributes: Record<string, number>; indices: number; material: number }[];
  }[];
  accessors: Accessor[];
  bufferViews: View[];
  animations: {
    name: string;
    channels: { sampler: number; target: { node: number; path: 'translation' | 'rotation' | 'scale' } }[];
    samplers: { output: number; interpolation?: string }[];
  }[];
}

const [, , source] = argv;
if (!source) throw new Error('usage : node scripts/models/player.ts <AnimationLibrary_Godot_Standard.glb>');
const file = readFileSync(source);
const hash = createHash('sha256').update(file).digest('hex');
if (hash !== SOURCE) throw new Error(`ce n'est pas le fichier attendu : son empreinte est ${hash}`);
const jsonLength = file.readUInt32LE(12);
const model = JSON.parse(file.toString('utf8', 20, 20 + jsonLength)) as Model;
const binary = file.subarray(20 + jsonLength + 8);

/** Ce que doit contenir le fichier source : son absence arrête tout. */
function found<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`absent du modèle : ${what}`);
  return value;
}

const WIDTHS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READERS: Record<number, [size: number, read: (at: number) => number]> = {
  5121: [1, (at) => binary.readUInt8(at)],
  5123: [2, (at) => binary.readUInt16LE(at)],
  5126: [4, (at) => binary.readFloatLE(at)],
};

/** Les lignes d'un accesseur, une par sommet, par os ou par image. */
function rowsOf(index: number): number[][] {
  const accessor = found(model.accessors[index], `accesseur ${String(index)}`);
  const { bufferView, byteOffset = 0, componentType, count, type } = accessor;
  const [size, read] = found(READERS[componentType], `type ${String(componentType)}`);
  const width = found(WIDTHS[type], type);
  const { byteOffset: start = 0, byteStride = width * size } = found(
    model.bufferViews[bufferView],
    `vue ${String(bufferView)}`,
  );
  return Array.from({ length: count }, (_, row) =>
    Array.from({ length: width }, (_, column) =>
      read(start + byteOffset + row * byteStride + column * size),
    ),
  );
}

const accessors: Omit<Accessor, 'byteOffset'>[] = [];
const bufferViews: View[] = [];
const chunks: Buffer[] = [];
let length = 0;
/** Ajoute ces nombres au fichier, et rend le rang de leur accesseur. */
function add(
  typed: Float32Array | Int8Array | Uint8Array | Uint16Array,
  accessor: Omit<Accessor, 'bufferView'>,
  view: Pick<View, 'target' | 'byteStride'> = {},
): number {
  const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...view });
  const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]);
  chunks.push(padded);
  length += padded.length;
  return accessors.push({ bufferView: bufferViews.length - 1, ...accessor }) - 1;
}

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
  if (node.translation) node.translation = node.translation.map((value) => rounded(SCALE * value, 6));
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

interface Vertex {
  at: number[];
  normal: number[];
  joint: number[];
  weight: number[];
}

const VERTEX = { target: 34962 };
const meshes = model.meshes.map(({ name, primitives }) => ({
  name,
  primitives: primitives.map(({ attributes, indices, material }) => {
    const rows = (attribute: string) => rowsOf(found(attributes[attribute], attribute));
    const [normals, joints, weights] = [rows('NORMAL'), rows('JOINTS_0'), rows('WEIGHTS_0')];
    // Sans texture, les sommets que seules leurs coordonnées de texture séparaient se
    // confondent. Au seizième de millimètre, un nombre se compresse mieux.
    const known = new Map<string, number>();
    const kept: Vertex[] = [];
    const place = rows('POSITION').map((position, index) => {
      const weight = weightBytes(found(weights[index], 'poids'));
      const vertex: Vertex = {
        at: position.map((value) => Math.round(SCALE * value * 16384) / 16384),
        normal: found(normals[index], 'normale').map((value) => Math.round(value * 127)),
        joint: found(joints[index], 'os').map((value, column) => (weight[column] ? value : 0)),
        weight,
      };
      const key = JSON.stringify(vertex);
      const rank = known.get(key) ?? kept.push(vertex) - 1;
      known.set(key, rank);
      return rank;
    });
    const count = kept.length;
    const column = (axis: number) => kept.map(({ at }) => at[axis] ?? 0);
    const corner = (pick: (...values: number[]) => number) => [0, 1, 2].map((axis) => pick(...column(axis)));
    const triangles = rowsOf(indices).map(([index = 0]) => found(place[index], 'sommet'));
    return {
      material,
      attributes: {
        POSITION: add(
          new Float32Array(kept.flatMap(({ at }) => at)),
          { componentType: 5126, count, type: 'VEC3', min: corner(Math.min), max: corner(Math.max) },
          VERTEX,
        ),
        NORMAL: add(
          new Int8Array(kept.flatMap(({ normal }) => [...normal, 0])),
          { componentType: 5120, normalized: true, count, type: 'VEC3' },
          { ...VERTEX, byteStride: 4 },
        ),
        JOINTS_0: add(
          new Uint8Array(kept.flatMap(({ joint }) => joint)),
          { componentType: 5121, count, type: 'VEC4' },
          VERTEX,
        ),
        WEIGHTS_0: add(
          new Uint8Array(kept.flatMap(({ weight }) => weight)),
          { componentType: 5121, normalized: true, count, type: 'VEC4' },
          VERTEX,
        ),
      },
      indices: add(
        new Uint16Array(triangles),
        { componentType: 5123, count: triangles.length, type: 'SCALAR' },
        { target: 34963 },
      ),
    };
  }),
}));

const skins = model.skins.map((skin) => {
  // Réduire un corps, c'est rapprocher ses os : leur pose de départ, déjà inversée, se rapproche
  // d'autant ; leur orientation ne change pas.
  const matrices = rowsOf(skin.inverseBindMatrices).map((row) =>
    (row as Matrix).map((value, index) => (index >= 12 && index < 15 ? SCALE * value : value)),
  );
  return {
    ...skin,
    inverseBindMatrices: add(new Float32Array(matrices.flat()), {
      componentType: 5126,
      count: matrices.length,
      type: 'MAT4',
    }),
  };
});

const slim = {
  asset: { version: '2.0', generator: 'scripts/models/player.ts' },
  extensionsUsed: ['KHR_mesh_quantization'],
  extensionsRequired: ['KHR_mesh_quantization'],
  scene: model.scene,
  scenes: model.scenes,
  nodes: model.nodes,
  skins,
  materials: model.materials,
  meshes,
  accessors,
  bufferViews,
  buffers: [{ byteLength: length }],
};
const text = Buffer.from(JSON.stringify(slim));
const json = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
const body = Buffer.concat(chunks);
const header = Buffer.alloc(20);
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + json.length + body.length, 8);
header.writeUInt32LE(json.length, 12);
header.write('JSON', 16);
const chunk = Buffer.alloc(8);
chunk.writeUInt32LE(body.length);
chunk.write('BIN\0', 4);
const out = fileURLToPath(new URL('../../src/scene/assets/player.glb', import.meta.url));
const written = Buffer.concat([header, json, chunk, body]);
writeFileSync(out, written);
console.log(`${out} : ${String(written.length)} octets, ${createHash('sha256').update(written).digest('hex')}`);
