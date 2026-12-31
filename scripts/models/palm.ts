// Le volume de la paume. Celle du modèle est une boîte : ici sa maille se coupe plus fin, prend le volume d'une vraie main,
// celle de WebXR, autour du premier os du pouce puis partout, s'arrondit, et reçoit sur le dos ses jointures et leurs tendons.
import { MathUtils, Matrix4, Ray, Vector3 } from 'three';
import { type Glb, found } from './glb.ts';
import { MARKS, type Mark, Rig, type Vertex } from './rig.ts';

type Triangle = readonly [number, number, number];
const { clamp, smoothstep } = MathUtils;

/** Une surface fermée, vue de quelque part. */
export class Surface {
  private readonly triangles: readonly (readonly [Vector3, Vector3, Vector3])[];

  constructor(points: readonly Vector3[], corners: readonly number[]) {
    const at = (corner: number) => found(points[corners[corner] ?? NaN], 'sommet');
    this.triangles = Array.from({ length: corners.length / 3 }, (_, rank) => [at(3 * rank), at(3 * rank + 1), at(3 * rank + 2)]);
  }

  /** À quelle distance on en sort en partant de là dans cette direction ; 0 si on ne la rencontre pas. */
  reach(from: Vector3, direction: Vector3): number {
    const [ray, met] = [new Ray(from, direction), new Vector3()];
    return this.triangles.reduce(
      (far, [one, two, three]) => (ray.intersectTriangle(one, two, three, false, met) ? Math.max(far, met.distanceTo(from)) : far),
      0,
    );
  }
}

/** Le volume d'une vraie main, à la taille de celle du modèle : vu du premier os de son pouce, et vu de son poignet. */
export type Volume = Record<'thumb' | 'hand', Surface>;

// La main de WebXR est plus petite que celle du modèle : de combien son pouce grossit, autour de son os ; un vingtième de plus
// que le reste, pour un coussinet qui se voie de loin.
const THUMB_SIZE = 1.282;
/** La base du majeur du modèle, vue du poignet, en mètres : la paume de l'autre main s'y aligne. */
const MIDDLE = new Vector3(0, 0.1119, 0.0048);

/** Un repère : son y suit `along`, et son x va vers `side`, au plus près. */
function frameAt(origin: Vector3, along: Vector3, side: Vector3): Matrix4 {
  const y = along.clone().normalize();
  const x = side.clone().addScaledVector(y, -side.dot(y)).normalize();
  return new Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(origin);
}

/** Le volume de cette main de WebXR, amené sur celle du modèle. */
export function volumeOf({ model, rowsOf }: Glb, rig: Rig, mark: Mark): Volume {
  const skin = found(model.skins[0], 'squelette de la main');
  const bones = new Map(
    rowsOf(skin.inverseBindMatrices).map((row, rank) => [
      found(model.nodes[skin.joints[rank] ?? NaN], 'os').name,
      new Matrix4().fromArray(row).invert(),
    ]),
  );
  const start = (bone: string) => new Vector3().setFromMatrixPosition(found(bones.get(bone), bone));
  // Dans ce modèle, un os a le dos de la main du côté de ses y.
  const back = (bone: string) => new Vector3().setFromMatrixColumn(found(bones.get(bone), bone), 1);

  const [root, knuckle] = [start('thumb-metacarpal'), start('thumb-phalanx-proximal')];
  const along = knuckle.clone().sub(root);
  const length = rig.seen(`thumb.02.${mark}`, `thumb.01.${mark}`).length();
  // Vu de l'os du modèle, la pulpe est du côté des z : x est donc à angle droit du dos.
  const thumb = new Matrix4()
    .makeScale(THUMB_SIZE, length / along.length(), THUMB_SIZE)
    .multiply(frameAt(root, along, back('thumb-metacarpal').cross(along)).invert());

  const [wrist, middle] = [start('wrist'), start('middle-finger-phalanx-proximal')];
  const size = MIDDLE.length() / wrist.distanceTo(middle);
  const hand = frameAt(new Vector3(), MIDDLE, new Vector3(mark === 'R' ? 1 : -1, 0, 0))
    .multiply(new Matrix4().makeScale(size, size, size))
    .multiply(frameAt(wrist, middle.clone().sub(wrist), back('middle-finger-metacarpal')).invert());

  const { attributes, indices } = found(model.meshes[0]?.primitives[0], 'peau de la main');
  const points = rowsOf(found(attributes.POSITION, 'POSITION'));
  const corners = rowsOf(indices).flat();
  const seen = (by: Matrix4) => new Surface(points.map((row) => new Vector3().fromArray(row).applyMatrix4(by)), corners);
  return { thumb: seen(thumb), hand: seen(hand) };
}

/** Un point d'une coque : où il est, et la part de chaque os qui le mène. */
export interface Point {
  at: Vector3;
  shares: ReadonlyMap<number, number>;
}

/** Une moyenne de parts, chacune à son poids. */
function mixed(all: readonly (readonly [ReadonlyMap<number, number>, number])[]): Map<number, number> {
  const mix = new Map<number, number>();
  for (const [shares, weight] of all) for (const [bone, share] of shares) mix.set(bone, (mix.get(bone) ?? 0) + weight * share);
  return mix;
}

/** Une coque de la peau, d'un seul tenant : deux sommets au même endroit n'y font qu'un point. */
export class Shell {
  readonly points: readonly Point[];
  readonly triangles: readonly Triangle[];
  private readonly around: readonly ReadonlySet<number>[];
  private readonly edges = new Map<string, number>();

  constructor(points: readonly Point[], triangles: readonly Triangle[]) {
    this.points = points;
    this.triangles = triangles;
    const around = points.map(() => new Set<number>());
    for (const [one, two, three] of triangles) {
      for (const [from, to] of [[one, two], [two, three], [three, one]] as const) {
        around[from]?.add(to);
        around[to]?.add(from);
        const edge = edgeOf(from, to);
        this.edges.set(edge, (this.edges.get(edge) ?? 0) + 1);
      }
    }
    this.around = around;
  }

  /** Les points de son bord : une arête n'y a qu'un triangle. */
  get rim(): Set<number> {
    return new Set([...this.edges].filter(([, count]) => count === 1).flatMap(([edge]) => edge.split(' ').map(Number)));
  }

  /** La même, chaque triangle coupé en quatre, sans changer de forme. */
  divided(): Shell {
    const points = [...this.points];
    const middles = new Map<string, number>();
    const between = (from: number, to: number) => {
      const edge = edgeOf(from, to);
      const [one, two] = [found(points[from], 'point'), found(points[to], 'point')];
      const middle =
        middles.get(edge) ??
        points.push({ at: one.at.clone().lerp(two.at, 0.5), shares: mixed([[one.shares, 0.5], [two.shares, 0.5]]) }) - 1;
      middles.set(edge, middle);
      return middle;
    };
    const triangles = this.triangles.flatMap(([one, two, three]): Triangle[] => {
      const [ahead, across, behind] = [between(one, two), between(two, three), between(three, one)];
      return [[one, ahead, behind], [ahead, two, across], [behind, across, three], [ahead, across, behind]];
    });
    return new Shell(points, triangles);
  }

  /** Déplace chaque point, vu de l'os où mène `inward` : `to` change ce qu'il reçoit. */
  move(inward: Matrix4, to: (seen: Vector3, point: Point, rank: number) => void): void {
    const outward = inward.clone().invert();
    this.points.forEach((point, rank) => {
      const seen = point.at.clone().applyMatrix4(inward);
      const before = seen.clone();
      to(seen, point, rank);
      if (!seen.equals(before)) point.at.copy(seen.applyMatrix4(outward));
    });
  }

  /**
   * Rapproche chaque point du milieu de ses voisins, de cette part ; négative, elle l'en éloigne. Avec `led`, les os qui le
   * mènent s'accordent aussi à ceux de ses voisins : la peau se tend au lieu de se plier.
   */
  relax(by: (point: Point, rank: number) => number, led = false): void {
    const relaxed = this.points.map((point, rank) => {
      const share = by(point, rank);
      if (share === 0) return point;
      const near = [...(this.around[rank] ?? [])].map((other) => found(this.points[other], 'voisin'));
      const middle = near.reduce((sum, { at }) => sum.add(at), new Vector3()).divideScalar(near.length);
      const others = near.map(({ shares }) => [shares, share / near.length] as const);
      return { at: point.at.clone().lerp(middle, share), shares: led ? mixed([[point.shares, 1 - share], ...others]) : point.shares };
    });
    this.points.forEach((point, rank) => Object.assign(point, relaxed[rank]));
  }

  /** Ses sommets, chacun tourné vers où regardent les triangles qui le touchent, les plus grands d'abord. */
  get vertices(): Vertex[] {
    const normals = this.points.map(() => new Vector3());
    for (const triangle of this.triangles) {
      const [one, two, three] = triangle.map((rank) => found(this.points[rank], 'point').at) as [Vector3, Vector3, Vector3];
      const facing = two.clone().sub(one).cross(three.clone().sub(one));
      for (const rank of triangle) normals[rank]?.add(facing);
    }
    return this.points.map((point, rank) => ({ ...point, normal: found(normals[rank], 'normale').normalize() }));
  }
}

function edgeOf(from: number, to: number): string {
  return from < to ? `${String(from)} ${String(to)}` : `${String(to)} ${String(from)}`;
}

/** Les coques de cette peau : ses points soudés, et le rang des triangles qui les font se toucher. */
export function shellsOf(vertices: readonly Vertex[], corners: readonly number[]): { shell: Shell; ranks: number[] }[] {
  const known = new Map<string, number>();
  const points: Point[] = [];
  const welded = vertices.map(({ at, shares }) => {
    const key = at.toArray().join();
    const rank = known.get(key) ?? points.push({ at: at.clone(), shares }) - 1;
    known.set(key, rank);
    return rank;
  });
  const leaders = points.map((_, rank) => rank);
  const leaderOf = (rank: number): number => {
    let at = rank;
    while (leaders[at] !== at) at = leaders[at] ?? at;
    return at;
  };
  const triangles = Array.from({ length: corners.length / 3 }, (_, rank) => {
    const corner = (at: number) => found(welded[corners[3 * rank + at] ?? NaN], 'sommet');
    const triangle: Triangle = [corner(0), corner(1), corner(2)];
    for (const other of triangle) leaders[leaderOf(other)] = leaderOf(triangle[0]);
    return triangle;
  });
  const groups = new Map<number, number[]>();
  triangles.forEach(([one], rank) => {
    const group = groups.get(leaderOf(one)) ?? [];
    groups.set(leaderOf(one), group);
    group.push(rank);
  });
  return [...groups.values()].map((ranks) => {
    const own = ranks.map((rank) => found(triangles[rank], 'triangle'));
    const kept = [...new Set(own.flat())];
    const placed = new Map(kept.map((point, rank) => [point, rank]));
    const at = (point: number) => placed.get(point) ?? NaN;
    const shell = new Shell(kept.map((point) => found(points[point], 'point')), own.map(([one, two, three]) => [at(one), at(two), at(three)]));
    return { shell, ranks };
  });
}

/** La paume qu'on sculpte : ses os, le volume d'une vraie main, et où mesurer chaque point. */
interface Work {
  shell: Shell;
  volume: Volume;
  /** 1 à droite, où le dos de la main est du côté des x ; -1 à gauche. */
  back: 1 | -1;
  hand: Matrix4;
  thumb: Matrix4;
  /** La longueur du premier os du pouce, en mètres. */
  length: number;
  /** La part d'un point que mène le pouce. */
  byThumb: (point: Point) => number;
  /** Où partent les os des doigts, vus du poignet. */
  seen: (bone: string) => Vector3;
}

/** Amène un point sur cette surface, autour de l'axe qui passe par `center`, de cette part. */
function onto(surface: Surface, center: Vector3, seen: Vector3, share: number, bounds: (from: number, reach: number) => number): void {
  const out = seen.clone().sub(center).setY(0);
  const from = out.length();
  if (share <= 0 || from < 1e-4) return;
  out.divideScalar(from);
  const reach = surface.reach(center, out);
  if (reach > 0) seen.addScaledVector(out, (bounds(from, reach) - from) * share);
}

/** Le coussinet : la peau autour du premier os du pouce prend le volume de celui d'une vraie main. */
function thenar({ shell, volume, thumb, length, byThumb }: Work): void {
  // Plus gros que cela, en mètres, il passerait dans la paume.
  const MOST = 0.038;
  shell.move(thumb, (seen, point) => {
    // Ni l'anneau du pouce, ni le poignet, ni ce que mène surtout la main.
    const share =
      smoothstep(byThumb(point), 0.15, 0.6) *
      clamp((0.98 * length - seen.y) / (0.22 * length), 0, 1) *
      smoothstep(seen.y, -0.45 * length, 0.05 * length);
    const center = new Vector3(0, Math.max(-0.55 * length, seen.y), 0);
    onto(volume.thumb, center, seen, share, (_, reach) => Math.min(MOST, reach));
  });
  // Le bord de la paume, lui, reste sur l'anneau du poignet : remonté, il laissait voir l'intérieur de la main.
  const { rim } = shell;
  for (let pass = 0; pass < 3; pass += 1) {
    shell.relax((point, rank) => {
      if (rim.has(rank)) return 0;
      const { y } = point.at.clone().applyMatrix4(thumb);
      return 0.5 * Math.min(1, 1.6 * byThumb(point)) * clamp((0.9 * length - y) / (0.2 * length), 0, 1);
    });
  }
}

/** Le reste de la paume et le dos de la main prennent leur volume, sauf au bord des doigts et au poignet. */
function heart({ shell, volume, hand, back, byThumb }: Work): void {
  shell.move(hand, (seen, point) => {
    const end = Math.abs(seen.z - 0.004) > 0.03 ? 0.096 : 0.1;
    const share = (1 - Math.min(1, 1.5 * byThumb(point))) * smoothstep(seen.y, 0.006, 0.028) * (1 - smoothstep(seen.y, end - 0.016, end));
    // Un point ne s'approche ni ne s'éloigne de plus d'un tiers : la main garde sa carrure.
    onto(volume.hand, new Vector3(-0.004 * back, seen.y, -0.004), seen, share, (from, reach) => clamp(reach, 0.72 * from, 1.3 * from));
  });
}

/** Arrondit les arêtes de la paume : la moyenne des voisins, puis l'inverse, qui l'empêche de rétrécir (Taubin, 1995). */
function rounded({ shell, hand }: Work): void {
  const { rim } = shell;
  for (let pass = 0; pass < 12; pass += 1) {
    shell.relax(({ at }, rank) => {
      const { y } = at.clone().applyMatrix4(hand);
      if (rim.has(rank)) return 0;
      return (pass % 2 === 0 ? 0.5 : -0.52) * smoothstep(y, 0.004, 0.018) * (1 - smoothstep(y, 0.1, 0.112));
    });
  }
}

/** Sur le dos, la tête de l'os de chaque doigt, et son tendon qui file vers le poignet. */
function knuckles({ shell, hand, back, byThumb, seen: startOf }: Work): void {
  const [HEIGHT, WIDTH] = [0.0038, 0.0062];
  const bell = (at: number, width: number) => Math.exp(-((at / width) ** 2));
  const bases = ['f_index.01', 'f_middle.01', 'f_ring.01', 'f_pinky.01'].map(startOf);
  shell.move(hand, (seen, point) => {
    const above = seen.x * back;
    if (above <= 0.004) return;
    const heights = bases.map(({ y, z }) => {
      const behind = y - seen.y;
      // Les tendons se rejoignent vers le poignet.
      const aside = seen.z - z * (1 - 0.45 * clamp(behind / y, 0, 1));
      const tendon = 0.42 * smoothstep(behind, 0, 0.02) * (1 - smoothstep(behind, 0.86 * y - 0.05, 0.86 * y));
      return bell(aside, WIDTH) * (bell(behind - 0.013, 0.011) + tendon);
    });
    const share = (1 - Math.min(1, 1.5 * byThumb(point))) * smoothstep(above, 0.004, 0.012);
    seen.x += back * HEIGHT * share * Math.max(0, ...heights);
  });
}

/** La peau entre le pouce et l'index se tend d'un bord à l'autre : elle faisait un pli, qui s'ouvrait quand la main pince. */
function web({ shell, hand, seen: startOf }: Work): void {
  const REACH = 0.034;
  const [root, thumb, index] = [startOf('thumb.01'), startOf('thumb.02'), startOf('f_index.01')];
  const span = index.clone().sub(thumb);
  const bone = thumb.clone().sub(root).normalize();
  const across = span.clone().addScaledVector(bone, -span.dot(bone)).normalize();
  const { rim } = shell;
  const shares = shell.points.map(({ at }, rank) => {
    if (rim.has(rank)) return 0;
    const seen = at.clone().applyMatrix4(hand);
    const from = seen.clone().sub(thumb);
    const nearest = thumb.clone().addScaledVector(span, clamp(from.dot(span) / span.lengthSq(), 0, 1));
    return (
      0.6 *
      (1 - smoothstep(seen.distanceTo(nearest), 0.45 * REACH, REACH)) *
      // Les deux anneaux gardent leur place, et le coussinet son volume.
      smoothstep(seen.distanceTo(index), 0.017, 0.03) *
      smoothstep(from.length(), 0.012, 0.024) *
      (1 - smoothstep(seen.y, 0.088, 0.1)) *
      smoothstep(from.dot(across), 0.001, 0.01)
    );
  });
  for (let pass = 0; pass < 40; pass += 1) shell.relax((_, rank) => shares[rank] ?? 0, true);
}

/** La paume de cette main, dont les doigts sont déjà à leur place : coupée plus fin, puis sculptée. */
function sculpted(palm: Shell, rig: Rig, mark: Mark, volume: Volume): Shell {
  const [hand, first, second] = [`hand.${mark}`, `thumb.01.${mark}`, `thumb.02.${mark}`];
  const [one, two] = [rig.rank(first), rig.rank(second)];
  const work: Work = {
    shell: palm.divided().divided(),
    volume,
    back: mark === 'R' ? 1 : -1,
    hand: rig.inwardOf(hand),
    thumb: rig.inwardOf(first),
    length: rig.seen(second, first).length(),
    byThumb: ({ shares }) => (shares.get(one) ?? 0) + (shares.get(two) ?? 0),
    seen: (bone) => rig.seen(`${bone}.${mark}`, hand),
  };
  for (const step of [thenar, heart, rounded, knuckles, web]) step(work);
  return work.shell;
}

/** Cette peau, dont les deux paumes ont pris le volume d'une vraie main ; ses autres coques ne changent pas. */
export function withPalms(
  vertices: readonly Vertex[],
  corners: readonly number[],
  rig: Rig,
  volumes: Record<Mark, Volume>,
): { vertices: Vertex[]; corners: number[] } {
  const shells = shellsOf(vertices, corners);
  const [all, gone, added] = [[...vertices], new Set<number>(), [] as number[]];
  for (const mark of MARKS) {
    const [hand, thumb] = [rig.rank(`hand.${mark}`), rig.rank(`thumb.01.${mark}`)];
    // La paume est la coque que mènent à la fois la main et le premier os du pouce.
    const led = ({ shares }: Point) => (shares.get(hand) ?? 0) > 0.05 && (shares.get(thumb) ?? 0) > 0.4;
    const palm = found(shells.find(({ shell }) => shell.points.some(led)), `paume ${mark}`);
    const shell = sculpted(palm.shell, rig, mark, volumes[mark]);
    for (const rank of palm.ranks) gone.add(rank);
    added.push(...shell.triangles.flat().map((point) => all.length + point));
    all.push(...shell.vertices);
  }
  return { vertices: all, corners: [...corners.filter((_, corner) => !gone.has(Math.floor(corner / 3))), ...added] };
}
