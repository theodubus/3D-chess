// Allège un modèle de Quaternius (glb) : garde la maille, le squelette, et la première image
// d'une seule animation, écrite comme pose des os ; le reste du fichier est jeté.
// `node slim-model.mjs source.glb Sitting_Idle_Loop src/scene/assets/player.glb`
import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';

const [, , source, animationName, out] = argv;
const file = readFileSync(source);
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
const binary = file.subarray(20 + jsonLength + 8);

const WIDTHS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READERS = {
  5121: [1, (at) => binary.readUInt8(at)],
  5123: [2, (at) => binary.readUInt16LE(at)],
  5126: [4, (at) => binary.readFloatLE(at)],
};
/** Les lignes d'un accesseur, une par sommet, par os ou par image. */
function rowsOf(index) {
  const { bufferView, byteOffset = 0, componentType, count, type } = gltf.accessors[index];
  const [size, read] = READERS[componentType];
  const { byteOffset: start = 0, byteStride = WIDTHS[type] * size } = gltf.bufferViews[bufferView];
  return Array.from({ length: count }, (_, row) =>
    Array.from({ length: WIDTHS[type] }, (_, column) =>
      read(start + byteOffset + row * byteStride + column * size),
    ),
  );
}

const slim = {
  asset: { version: '2.0', generator: 'slim-model.mjs' },
  extensionsUsed: ['KHR_mesh_quantization'],
  extensionsRequired: ['KHR_mesh_quantization'],
  scene: gltf.scene,
  scenes: gltf.scenes,
  nodes: gltf.nodes,
  skins: gltf.skins,
  materials: gltf.materials,
  meshes: [],
  accessors: [],
  bufferViews: [],
};
const chunks = [];
let length = 0;
function add(bytes, accessor, view = {}) {
  slim.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...view });
  const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]);
  chunks.push(padded);
  length += padded.length;
  return slim.accessors.push({ bufferView: slim.bufferViews.length - 1, ...accessor }) - 1;
}
const bytesOf = (typed) => Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);

// La pose : la première image de l'animation, à la place de la pose de repos des os.
const animation = gltf.animations.find(({ name }) => name === animationName);
for (const { sampler, target } of animation.channels) {
  const { output, interpolation = 'LINEAR' } = animation.samplers[sampler];
  gltf.nodes[target.node][target.path] = rowsOf(output)[interpolation === 'CUBICSPLINE' ? 1 : 0];
}
for (const node of gltf.nodes) {
  // Les échelles ne s'écartent de 1 que par le bruit des nombres : sans elles, un os garde
  // exactement sa longueur.
  if (node.scale?.some((value) => Math.abs(value - 1) > 1e-3)) throw new Error(`${node.name} : échelle`);
  delete node.scale;
  // Un os suit son axe au micromètre près : le bruit des nombres l'en écartait de moins.
  if (node.translation) node.translation = node.translation.map((value) => Number(value.toFixed(6)));
  if (node.rotation) node.rotation = node.rotation.map((value) => Number(value.toFixed(7)));
}

/** Quatre poids de somme 255 : ce que perd l'arrondi revient au plus lourd. */
function weightBytes(weights) {
  const sum = weights.reduce((total, weight) => total + weight, 0);
  const rounded = weights.map((weight) => Math.round((weight / sum) * 255));
  const lost = 255 - rounded.reduce((total, weight) => total + weight, 0);
  rounded[rounded.indexOf(Math.max(...rounded))] += lost;
  return rounded;
}

for (const { name, primitives } of gltf.meshes) {
  slim.meshes.push({
    name,
    primitives: primitives.map(({ attributes, indices, material }) => {
      const positions = rowsOf(attributes.POSITION);
      const normals = rowsOf(attributes.NORMAL);
      const joints = rowsOf(attributes.JOINTS_0);
      const weights = rowsOf(attributes.WEIGHTS_0).map(weightBytes);
      // Sans texture, les sommets que seules leurs coordonnées de texture séparaient se
      // confondent. Au seizième de millimètre, un nombre se compresse mieux.
      const known = new Map();
      const kept = [];
      const place = positions.map((position, index) => {
        const at = position.map((value) => Math.round(value * 16384) / 16384);
        const normal = normals[index].map((value) => Math.round(value * 127));
        const weight = weights[index];
        const joint = joints[index].map((value, column) => (weight[column] ? value : 0));
        const key = [at, normal, joint, weight].join();
        if (!known.has(key)) known.set(key, kept.push({ at, normal, joint, weight }) - 1);
        return known.get(key);
      });
      const count = kept.length;
      const column = (axis) => kept.map(({ at }) => at[axis]);
      const vertex = { target: 34962 };
      return {
        material,
        attributes: {
          POSITION: add(
            bytesOf(new Float32Array(kept.flatMap(({ at }) => at))),
            {
              componentType: 5126,
              count,
              type: 'VEC3',
              min: [0, 1, 2].map((axis) => Math.min(...column(axis))),
              max: [0, 1, 2].map((axis) => Math.max(...column(axis))),
            },
            vertex,
          ),
          NORMAL: add(
            bytesOf(new Int8Array(kept.flatMap(({ normal }) => [...normal, 0]))),
            { componentType: 5120, normalized: true, count, type: 'VEC3' },
            { ...vertex, byteStride: 4 },
          ),
          JOINTS_0: add(
            bytesOf(new Uint8Array(kept.flatMap(({ joint }) => joint))),
            { componentType: 5121, count, type: 'VEC4' },
            vertex,
          ),
          WEIGHTS_0: add(
            bytesOf(new Uint8Array(kept.flatMap(({ weight }) => weight))),
            { componentType: 5121, normalized: true, count, type: 'VEC4' },
            vertex,
          ),
        },
        indices: add(
          bytesOf(new Uint16Array(rowsOf(indices).map(([index]) => place[index]))),
          { componentType: 5123, count: gltf.accessors[indices].count, type: 'SCALAR' },
          { target: 34963 },
        ),
      };
    }),
  });
}
for (const skin of slim.skins) {
  const matrices = rowsOf(skin.inverseBindMatrices);
  skin.inverseBindMatrices = add(bytesOf(new Float32Array(matrices.flat())), {
    componentType: 5126,
    count: matrices.length,
    type: 'MAT4',
  });
}

slim.buffers = [{ byteLength: length }];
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
writeFileSync(out, Buffer.concat([header, json, chunk, body]));
