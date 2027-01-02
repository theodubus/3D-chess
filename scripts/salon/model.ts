// Range des mailles, leurs images et ce qu'elles disent d'elles-mêmes dans un fichier `.glb`.
import { GlbWriter } from '../models/glb.ts';

type Typed = Float32Array | Int8Array | Uint8Array | Int16Array;
const COMPONENTS = new Map<unknown, number>([[Int8Array, 5120], [Uint8Array, 5121], [Int16Array, 5122], [Float32Array, 5126]]);

/** Des nombres par sommet : tant par ligne, et s'ils se lisent entre -1 et 1, ou 0 et 1. */
export interface Rows {
  values: Typed;
  width: 1 | 2 | 3 | 4;
  normalized?: boolean;
}

/** La matière d'une maille : ses images sont des adresses `data:`, et `other` voyage à la place de la rugosité. */
export interface Skin {
  color?: readonly number[];
  map?: string;
  other?: string;
  relief?: string;
  rough?: number;
  metal?: number;
  unlit?: boolean;
  both?: boolean;
}

/** Une maille à sa place ; `extras`, ce que le décor en lit. */
export interface Piece {
  name: string;
  extras: Record<string, unknown>;
  attributes: Record<string, Rows>;
  /** De combien chaque nombre change quand la maille prend son autre forme. */
  target?: Record<string, Rows>;
  index: ArrayLike<number>;
  skin?: Skin;
  at?: readonly number[];
  turn?: readonly number[];
  scale?: readonly number[];
  children?: Piece[];
}

export class ModelWriter {
  private readonly writer = new GlbWriter();
  private readonly nodes: object[] = [];
  private readonly meshes: object[] = [];
  private readonly materials: object[] = [];
  private readonly images: object[] = [];
  private readonly textures: object[] = [];
  private readonly known = new Map<string, number>();

  /** Ajoute cet objet et ce qu'il porte ; rend son rang. */
  add({ name, extras, attributes, target, index, skin = {}, at, turn, scale, children = [] }: Piece): number {
    const kids = children.map((child) => this.add(child));
    const all = (rows: Record<string, Rows>) => Object.fromEntries(Object.entries(rows).map(([kind, one]) => [kind, this.rows(one, kind === 'POSITION')]));
    const indices = Uint32Array.from(index);
    const small = indices.every((value) => value < 65535);
    this.meshes.push({
      primitives: [
        {
          attributes: all(attributes),
          indices: this.writer.add(small ? Uint16Array.from(indices) : indices, { componentType: small ? 5123 : 5125, count: indices.length, type: 'SCALAR' }, { target: 34963 }),
          material: this.material(skin),
          ...(target && { targets: [all(target)] }),
        },
      ],
      ...(target && { weights: [0] }),
    });
    return (
      this.nodes.push({
        name,
        mesh: this.meshes.length - 1,
        extras,
        ...(at && { translation: at }),
        ...(turn && { rotation: turn }),
        ...(scale && { scale }),
        ...(kids.length > 0 && { children: kids }),
      }) - 1
    );
  }

  /** Le fichier entier ; `roots`, les objets qui ne sont portés par aucun autre. */
  file(roots: number[], copyright: string): Buffer {
    const { nodes, meshes, materials, images, textures } = this;
    const needed = ['KHR_mesh_quantization', 'EXT_texture_webp'];
    return this.writer.file({
      asset: { version: '2.0', generator: 'scripts/salon/pack.ts', copyright },
      extensionsUsed: [...needed, 'KHR_materials_unlit'],
      extensionsRequired: needed,
      scene: 0,
      scenes: [{ nodes: roots }],
      samplers: [{ magFilter: 9729, minFilter: 9987 }],
      nodes,
      meshes,
      materials,
      images,
      textures,
    });
  }

  private rows({ values, width, normalized = false }: Rows, bounded: boolean): number {
    const count = values.length / width;
    const size = values.BYTES_PER_ELEMENT;
    // Chaque ligne commence sur un multiple de quatre octets : le format l'exige.
    const padded = Math.ceil((width * size) / 4) * (4 / size);
    const Kind = values.constructor as new (length: number) => Typed;
    const wide = new Kind(count * padded);
    for (let row = 0; row < count; row += 1) wide.set(values.subarray(row * width, (row + 1) * width), row * padded);
    const column = (at: number) => Array.from({ length: count }, (_, row) => values[row * width + at] ?? 0);
    const reduced = (pick: (one: number, other: number) => number) => Array.from({ length: width }, (_, at) => column(at).reduce(pick));
    return this.writer.add(
      wide,
      {
        componentType: COMPONENTS.get(values.constructor) ?? 0,
        count,
        type: ['SCALAR', 'VEC2', 'VEC3', 'VEC4'][width - 1] ?? '',
        ...(normalized && { normalized }),
        ...(bounded && { min: reduced((a, b) => Math.min(a, b)), max: reduced((a, b) => Math.max(a, b)) }),
      },
      { target: 34962, ...(padded !== width && { byteStride: padded * size }) },
    );
  }

  private material({ color = [1, 1, 1], map, other, relief, rough = 1, metal = 0, unlit = false, both = false }: Skin): number {
    const made = {
      pbrMetallicRoughness: {
        baseColorFactor: [...color, 1],
        roughnessFactor: rough,
        metallicFactor: metal,
        ...(map && { baseColorTexture: { index: this.texture(map) } }),
        ...(other && { metallicRoughnessTexture: { index: this.texture(other) } }),
      },
      ...(relief && { normalTexture: { index: this.texture(relief) } }),
      ...(both && { doubleSided: true }),
      ...(unlit && { extensions: { KHR_materials_unlit: {} } }),
    };
    const key = JSON.stringify(made);
    const rank = this.known.get(key) ?? this.materials.push(made) - 1;
    this.known.set(key, rank);
    return rank;
  }

  /** Une image ne s'écrit qu'une fois, même si plusieurs mailles la portent. */
  private texture(image: string): number {
    const before = this.known.get(image);
    if (before !== undefined) return before;
    const bufferView = this.writer.addBytes(Buffer.from(image.slice(image.indexOf(',') + 1), 'base64'));
    const source = this.images.push({ bufferView, mimeType: 'image/webp' }) - 1;
    const rank = this.textures.push({ sampler: 0, extensions: { EXT_texture_webp: { source } } }) - 1;
    this.known.set(image, rank);
    return rank;
  }
}
