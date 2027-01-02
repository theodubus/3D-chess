// Le bas du feu : ses bûches, son lit de braises et ses deux chenets, vus du foyer, x le long du mur et z vers la pièce.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { found } from '../models/glb.ts';
import { dice } from './dice.ts';

type Point = [number, number, number];
/** La matière de chaque point, telle que la lit `logs.frag.glsl`. */
const MATTER = { bark: 0, wood: 1, iron: 2, brass: 3, coal: 4 };
/** La hauteur de l'âtre. */
const FLOOR = 0.328;
/** Les bûches : d'où à où, leur rayon, leur tirage, et si elles sont fendues. */
const LOGS = [
  { a: [-0.3, 0.428, 0.118], b: [0.29, 0.43, 0.112], r: 0.046, seed: 3, split: false },
  { a: [-0.25, 0.42, 0.238], b: [0.275, 0.418, 0.226], r: 0.039, seed: 8, split: true },
  { a: [-0.2, 0.488, 0.196], b: [0.235, 0.506, 0.148], r: 0.033, seed: 14, split: true },
];
const BED = { wide: 0.25, deep: 0.085, high: 0.02, middle: 0.175 };
/** Les boules des chenets : rayon et hauteur, du bas vers le haut. */
const KNOB = [[0, 0], [0.01, 0.002], [0.007, 0.008], [0.014, 0.014], [0.0175, 0.024], [0.0165, 0.033], [0.01, 0.041], [0, 0.044]];

class Heap {
  readonly at: number[] = [];
  readonly uv: number[] = [];
  readonly matter: number[] = [];
  readonly index: number[] = [];

  grid(columns: number, rows: number, matterAt: (column: number, row: number) => number, point: (u: number, v: number) => Point, uv: (u: number, v: number) => [number, number]): void {
    const first = this.matter.length;
    for (let j = 0; j <= rows; j += 1) {
      for (let i = 0; i <= columns; i += 1) {
        this.at.push(...point(i / columns, j / rows));
        this.uv.push(...uv(i / columns, j / rows));
        this.matter.push(matterAt(i, j));
      }
    }
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < columns; i += 1) {
        const a = first + j * (columns + 1) + i;
        this.index.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1);
      }
    }
  }

  /** Une bûche : jamais tout à fait ronde, un peu courbe, souvent fendue d'un côté. */
  log({ a, b, r, seed, split }: (typeof LOGS)[number]): void {
    const roll = dice(seed * 7919);
    const [from, to] = [new Vector3().fromArray(a), new Vector3().fromArray(b)];
    const along = to.sub(from);
    const long = along.length();
    const way = along.clone().normalize();
    const side = new Vector3(0, 1, 0).cross(way).normalize();
    const up = way.clone().cross(side);
    const waves = Array.from({ length: 4 }, (_, n) => ({ n: n + 2, phase: roll(0, 7), size: roll(0.012, 0.04), pitch: roll(2, 9), shift: roll(0, 7) }));
    const drawn = roll(0, 1) < 0.6 ? roll(0.2, 2.9) : undefined;
    const face = split ? drawn : undefined;
    const flat = roll(0.35, 0.6);
    const bow = roll(-0.006, 0.006);
    const radius = (turn: number, v: number): { far: number; cut: boolean } => {
      const bumps = waves.reduce((sum, { n, phase, size, pitch, shift }) => sum + size * Math.sin(n * turn + phase + 0.6 * Math.sin(pitch * v + shift)), 0);
      const round = r * (0.97 + 0.05 * v + bumps);
      const cos = face === undefined ? 0 : Math.cos(turn - face);
      const cut = cos > 0 ? (flat * r * (1 + 0.06 * Math.sin(11 * v + seed))) / cos : Infinity;
      return { far: Math.min(round, cut), cut: cut < round };
    };
    const place = (turn: number, v: number, share = 1): Point => {
      const far = radius(turn, v).far * share;
      return from
        .clone()
        .addScaledVector(along, v)
        .addScaledVector(side, far * Math.cos(turn))
        .addScaledVector(up, far * Math.sin(turn) + bow * Math.sin(Math.PI * v))
        .toArray();
    };
    const columns = 30;
    this.grid(
      columns,
      18,
      (i, j) => (radius((2 * Math.PI * i) / columns, j / 18).cut ? MATTER.wood : MATTER.bark),
      (u, v) => place(2 * Math.PI * u, v),
      (u, v) => [(u * 2 * Math.PI * r) / 0.28 + seed * 0.37, (v * long) / 0.28],
    );
    // Un bout se reconnaît à sa coordonnée, au-delà de 9 : la matière y dessine des cernes.
    for (const end of [0, 1]) this.grid(columns, 3, () => MATTER.wood, (u, v) => place((end ? 1 : -1) * 2 * Math.PI * u, end, 1 - v), (_, v) => [0, 10 + (1 - v)]);
  }

  /** Un volume tourné, debout, décrit par son profil. */
  turned(profile: number[][], [x, y, z]: Point, matter: number): void {
    const last = profile.length - 1;
    this.grid(20, last, () => matter, (u, v) => {
      const [r = 0, high = 0] = found(profile[Math.round(v * last)], 'profil');
      return [x - r * Math.cos(2 * Math.PI * u), y + high, z + r * Math.sin(2 * Math.PI * u)];
    }, () => [0, 0]);
  }

  bar(low: Point, high: Point, matter: number): void {
    const corner = (k: number): Vector3 => new Vector3(...([0, 1, 2].map((axis) => (k & (1 << axis) ? high : low)[axis]) as Point));
    for (const face of [[0, 1, 2], [5, 4, 7], [4, 0, 6], [1, 5, 3], [2, 3, 6], [4, 5, 0]]) {
      const [p, q, s] = face.map(corner) as [Vector3, Vector3, Vector3];
      this.grid(1, 1, () => matter, (u, v) => p.clone().addScaledVector(q.clone().sub(p), u).addScaledVector(s.clone().sub(p), v).toArray(), () => [0, 0]);
    }
  }

  /** Le lit de braises : un tas bas, bosselé, plus haut au milieu. */
  bed({ wide, deep, high, middle }: typeof BED): void {
    const lump = (x: number, z: number) => 0.5 + 0.25 * Math.sin(x * 131 + 3 * Math.sin(z * 90)) + 0.25 * Math.sin(z * 173 + 2 * Math.sin(x * 77));
    this.grid(64, 22, () => MATTER.coal, (u, v) => {
      const [across, out] = [2 * u - 1, 1 - 2 * v];
      const [x, z] = [across * wide * 1.15, out * deep * 1.15];
      const near = Math.max(0, 1 - across ** 2 - out ** 2);
      return [x, FLOOR - 0.004 + high * Math.sqrt(near) * (0.72 + 0.5 * lump(x, z)), middle + z];
    }, (u, v) => [2 * u - 1, 2 * v - 1]);
  }

  /** Deux chenets de fer, à boule de laiton : ce qui porte les bûches. */
  andirons(): void {
    for (const x of [-0.205, 0.205]) {
      this.bar([x - 0.009, 0.358, 0.075], [x + 0.009, 0.379, 0.288], MATTER.iron);
      this.bar([x - 0.009, FLOOR, 0.08], [x + 0.009, 0.36, 0.098], MATTER.iron);
      this.bar([x - 0.0075, FLOOR, 0.283], [x + 0.0075, 0.462, 0.298], MATTER.iron);
      this.bar([x - 0.045, FLOOR, 0.282], [x + 0.045, FLOOR + 0.014, 0.298], MATTER.iron);
      this.turned(KNOB, [x, 0.46, 0.2905], MATTER.brass);
    }
  }
}

/** Le bas du feu en une maille ; `_KIND` dit la matière de chaque point. */
export function buildLogs(): BufferGeometry {
  const heap = new Heap();
  for (const log of LOGS) heap.log(log);
  heap.bed(BED);
  heap.andirons();
  const geometry = new BufferGeometry();
  for (const [name, values, width] of [['position', heap.at, 3], ['uv', heap.uv, 2], ['_kind', heap.matter, 1]] as const) {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), width));
  }
  geometry.setIndex(heap.index);
  geometry.computeVertexNormals();
  return geometry;
}
