import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { type Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Body } from '../src/scene/body';
import { Decor } from '../src/scene/decor/decor';
import { type Part, partsOf } from '../src/scene/decor/kinds';
import salon from '../src/scene/decor/salon.json';
import { seeSkin } from './player-model';
import { SeatedTable } from './seated-table';

interface Material {
  normalTexture?: unknown;
  pbrMetallicRoughness: Record<string, unknown>;
}

/** Lit le fichier du salon dans le dépôt, sans ses images : Node n'en décode aucune. */
export async function loadSalonModel(): Promise<Object3D> {
  const file = gunzipSync(readFileSync('src/scene/assets/salon.bin'));
  const long = file.readUInt32LE(12);
  const model = JSON.parse(file.toString('utf8', 20, 20 + long)) as Record<string, unknown> & { materials: Material[] };
  for (const name of ['images', 'textures']) Reflect.deleteProperty(model, name);
  for (const material of model.materials) {
    delete material.normalTexture;
    for (const name of ['baseColorTexture', 'metallicRoughnessTexture']) Reflect.deleteProperty(material.pbrMetallicRoughness, name);
  }
  // Le texte raccourci se complète par des espaces : rien ne bouge derrière lui.
  file.fill(' ', 20, 20 + long).write(JSON.stringify(model), 20);
  const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const { scene } = await new GLTFLoader().parseAsync(bytes, '');
  return scene;
}

/** Le salon de la page, tel que le montent ses modules. */
export async function loadSalon(): Promise<Decor> {
  return new Decor(await loadSalonModel(), salon);
}

/** La table du salon : elle mesure en plus ce qu'un corps traverse de son fauteuil et de son coussin. */
export class SalonTable extends SeatedTable {
  /** Le plus profond qu'un point du siège est entré dans un corps, en mètres, et à quel moment. */
  readonly pressed: Record<'chair' | 'cushion', { depth: number; at: string }> = { chair: { depth: 0, at: '' }, cushion: { depth: 0, at: '' } };
  private readonly decor: Decor;
  private measures = 0;
  /** Le devant de chaque fauteuil : il ne bouge pas. */
  private readonly backs = new Map<Body, Front>();

  constructor(model: Object3D, start: ConstructorParameters<typeof SeatedTable>[1], decor: Decor) {
    super(model, start, decor);
    this.decor = decor;
  }

  override measure(at: string): void {
    super.measure(at);
    this.measures += 1;
    // Un dos va bien moins vite qu'une main : une mesure sur trente le suit.
    if (this.measures % 30) return;
    // Une seconde : le coussin a fini de céder ou de se regonfler sous ce dos.
    this.decor.live(1, new Vector3(2, 1.5, 2), { w: this.play.leanOf('w'), b: this.play.leanOf('b') });
    this.scene.updateMatrixWorld(true);
    for (const [name, body] of [['blancs', this.white], ['noirs', this.black]] as const) this.press(body, `${at}, ${name}`);
  }

  private press(body: Body, at: string): void {
    const seat = body.parent;
    if (!seat) throw new Error('un corps sans place');
    for (const kind of ['chair', 'cushion'] as const) {
      const parts = partsOf(seat).filter(({ name }) => name.startsWith(kind));
      const front = (kind === 'chair' && this.backs.get(body)) || new Front(parts, body);
      if (kind === 'chair') this.backs.set(body, front);
      seeSkin(body, (point, bone) => {
        if (!/^(hips|spine|thigh|upper_arm|shoulder)/.test(bone)) return;
        const depth = front.depthAt(body.worldToLocal(point));
        if (depth > this.pressed[kind].depth) this.pressed[kind] = { depth, at: `${at}, ${bone} en ${point.toArray().map((value) => value.toFixed(2)).join(' ')}` };
      });
    }
  }
}

// Le côté d'une case, en mètres, et au-delà de quoi un point n'est plus entré par devant : il est derrière le dossier.
const CELL = 0.005;
const THROUGH = 0.06;

/** Le devant d'un dossier ou d'un coussin, tel que le voit le dos qui s'y adosse : sa surface la plus avancée, case par case. */
class Front {
  private readonly cells = new Map<string, { z: number; slope: number }>();

  constructor(parts: Part[], body: Body) {
    for (const part of parts) {
      const { index, attributes } = part.geometry;
      if (!index || !attributes.position) throw new Error('maille sans triangles');
      const points = Array.from({ length: attributes.position.count }, (_, vertex) =>
        body.worldToLocal(part.getVertexPosition(vertex, new Vector3()).applyMatrix4(part.matrixWorld)));
      for (let corner = 0; corner < index.count; corner += 3) {
        const [a, b, c] = [0, 1, 2].map((rank) => points[index.getX(corner + rank)]) as [Vector3, Vector3, Vector3];
        // Plus bas que l'assise, rien ne porte un dos.
        if (Math.max(a.y, b.y, c.y) > 0.5) this.draw(a, b, c);
      }
    }
  }

  /** De combien ce point est entré, en mètres, au plus court de la surface. */
  depthAt({ x, y, z }: Vector3): number {
    const cell = this.cells.get(`${String(Math.round(x / CELL))},${String(Math.round(y / CELL))}`);
    if (!cell || z < cell.z || z > cell.z + THROUGH) return 0;
    return (z - cell.z) * cell.slope;
  }

  private draw(a: Vector3, b: Vector3, c: Vector3): void {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    // Seul compte ce qui fait face au dos, ou presque.
    if (-normal.z < 0.3) return;
    const range = (one: number, other: number, third: number) => [Math.ceil(Math.min(one, other, third) / CELL), Math.floor(Math.max(one, other, third) / CELL)] as const;
    const [left, right] = range(a.x, b.x, c.x);
    const [low, high] = range(a.y, b.y, c.y);
    const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    for (let column = left; column <= right; column += 1) {
      for (let row = low; row <= high; row += 1) {
        const [x, y] = [column * CELL, row * CELL];
        const u = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / area;
        const v = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = a.z + u * (b.z - a.z) + v * (c.z - a.z);
        const key = `${String(column)},${String(row)}`;
        if (z < (this.cells.get(key)?.z ?? Infinity)) this.cells.set(key, { z, slope: -normal.z });
      }
    }
  }
}
