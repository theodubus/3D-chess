// Lit et écrit un fichier `.glb` : ses nombres par lignes, une par sommet, par os ou par image.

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
export interface Node {
  name: string;
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}
export interface Model {
  asset: { version: string; copyright?: string };
  scene: number;
  scenes: unknown[];
  nodes: Node[];
  skins: { inverseBindMatrices: number; joints: number[] }[];
  materials: { name: string }[];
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

/** Un fichier lu : ce qu'il décrit, et les lignes de chacun de ses accesseurs. */
export interface Glb {
  model: Model;
  rowsOf: (accessor: number) => number[][];
}

/** Ce que doit contenir un fichier source : son absence arrête tout. */
export function found<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`absent du modèle : ${what}`);
  return value;
}

const WIDTHS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READERS: Record<number, [size: number, read: (from: Buffer, at: number) => number]> = {
  5120: [1, (from, at) => from.readInt8(at)],
  5121: [1, (from, at) => from.readUInt8(at)],
  5123: [2, (from, at) => from.readUInt16LE(at)],
  5126: [4, (from, at) => from.readFloatLE(at)],
};

export function readGlb(file: Buffer): Glb {
  const jsonLength = file.readUInt32LE(12);
  const model = JSON.parse(file.toString('utf8', 20, 20 + jsonLength)) as Model;
  const binary = file.subarray(20 + jsonLength + 8);
  const rowsOf = (index: number) => {
    const accessor = found(model.accessors[index], `accesseur ${String(index)}`);
    const { bufferView, byteOffset = 0, componentType, count, type } = accessor;
    const [size, read] = found(READERS[componentType], `type ${String(componentType)}`);
    const width = found(WIDTHS[type], type);
    const { byteOffset: start = 0, byteStride = width * size } = found(model.bufferViews[bufferView], `vue ${String(bufferView)}`);
    return Array.from({ length: count }, (_, row) =>
      Array.from({ length: width }, (_, column) => read(binary, start + byteOffset + row * byteStride + column * size)),
    );
  };
  return { model, rowsOf };
}

/** Un fichier en train de s'écrire : ses nombres d'abord, puis ce qui les décrit. */
export class GlbWriter {
  private readonly accessors: Omit<Accessor, 'byteOffset'>[] = [];
  private readonly bufferViews: View[] = [];
  private readonly chunks: Buffer[] = [];
  private length = 0;

  /** Ajoute ces nombres, et rend le rang de leur accesseur. */
  add(
    typed: Float32Array | Int8Array | Uint8Array | Int16Array | Uint16Array | Uint32Array,
    accessor: Omit<Accessor, 'bufferView'>,
    view: Pick<View, 'target' | 'byteStride'> = {},
  ): number {
    const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    this.bufferViews.push({ buffer: 0, byteOffset: this.length, byteLength: bytes.length, ...view });
    this.length += this.push(bytes);
    return this.accessors.push({ bufferView: this.bufferViews.length - 1, ...accessor }) - 1;
  }

  /** Ajoute ces octets tels quels, une image par exemple, et rend le rang de leur vue. */
  addBytes(bytes: Buffer): number {
    this.bufferViews.push({ buffer: 0, byteOffset: this.length, byteLength: bytes.length });
    this.length += this.push(bytes);
    return this.bufferViews.length - 1;
  }

  private push(bytes: Buffer): number {
    const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]);
    this.chunks.push(padded);
    return padded.length;
  }

  /** Le fichier entier, décrit par `model`. */
  file(model: object): Buffer {
    const { accessors, bufferViews, length } = this;
    const text = Buffer.from(JSON.stringify({ ...model, accessors, bufferViews, buffers: [{ byteLength: length }] }));
    const json = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
    const header = Buffer.alloc(20);
    header.write('glTF');
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(28 + json.length + length, 8);
    header.writeUInt32LE(json.length, 12);
    header.write('JSON', 16);
    const chunk = Buffer.alloc(8);
    chunk.writeUInt32LE(length);
    chunk.write('BIN\0', 4);
    return Buffer.concat([header, json, chunk, ...this.chunks]);
  }
}
