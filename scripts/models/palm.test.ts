import { BoxGeometry, type BufferGeometry, IcosahedronGeometry, Matrix4, SphereGeometry, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import type { Glb, Model } from './glb.ts';
import { madeUpRig } from './made-up-rig.ts';
import { Shell, Surface, shellsOf, volumeOf, withPalms } from './palm.ts';
import type { Vertex } from './rig.ts';

const rig = madeUpRig();
const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];

/** Les points et les coins d'une forme de three.js, déplacée là. */
function shapeOf(geometry: BufferGeometry, at = new Vector3()): { points: Vector3[]; corners: number[] } {
  for (const name of ['uv', 'normal']) geometry.deleteAttribute(name);
  const { attributes, index } = mergeVertices(geometry);
  const { position } = attributes;
  if (!position || !index) throw new Error('forme sans triangles');
  return {
    points: Array.from({ length: position.count }, (_, rank) => new Vector3().fromBufferAttribute(position, rank).add(at)),
    corners: [...index.array],
  };
}

describe('Surface', () => {
  it('dit à quelle distance on en sort, la plus lointaine, et zéro quand on ne la rencontre pas', () => {
    const { points, corners } = shapeOf(new BoxGeometry(2, 2, 2));
    const [box, away] = [new Surface(points, corners), new Vector3(0.1, 0.2, -4)];
    expect(box.reach(new Vector3(0.2, 0.1, 0.3), X)).toBeCloseTo(0.8, 9);
    expect(box.reach(away, Z)).toBeCloseTo(5, 9);
    expect(box.reach(away, Y)).toBe(0);
  });
});

describe('Shell', () => {
  const square = () =>
    new Shell(
      [[0, 0], [2, 0], [2, 2], [0, 2]].map(([x = 0, y = 0], rank) => ({ at: new Vector3(x, y, 0), shares: new Map([[rank < 2 ? 1 : 2, 1]]) })),
      [[0, 1, 2], [0, 2, 3]],
    );

  it('se coupe en quatre sans changer de forme, et partage les os de chaque arête', () => {
    const cut = square().divided();
    expect(cut.points).toHaveLength(9);
    expect(cut.triangles).toHaveLength(8);
    expect(cut.points.every(({ at }) => at.x >= 0 && at.x <= 2 && at.y >= 0 && at.y <= 2 && at.z === 0)).toBe(true);
    const middle = cut.points.find(({ at }) => at.x === 1 && at.y === 1);
    expect(middle?.shares).toEqual(new Map([[1, 0.5], [2, 0.5]]));
    // Les triangles gardent leur sens : leurs normales regardent toutes du même côté.
    expect(cut.vertices.every(({ normal }) => normal.distanceTo(Z) < 1e-9)).toBe(true);
    expect(cut.rim).toEqual(new Set([...cut.points.keys()].filter((rank) => cut.points[rank] !== middle)));
  });

  it('se détend vers le milieu des voisins, os compris si on le demande, et seulement là où on le dit', () => {
    const cut = square().divided();
    const rank = cut.points.findIndex(({ at }) => at.x === 1 && at.y === 1);
    const middle = cut.points[rank];
    middle?.at.setZ(1);
    cut.relax((_, at) => (at === rank ? 0.5 : 0));
    expect(middle?.at.toArray()).toEqual([1, 1, 0.5]);
    expect(cut.points.filter(({ at }) => at.z !== 0)).toEqual([middle]);
    middle?.at.setX(1.5);
    if (middle) middle.shares = new Map([[3, 1]]);
    cut.relax((_, at) => (at === rank ? 0.4 : 0), true);
    expect(middle?.at.x).toBeCloseTo(1.3, 9);
    expect(middle?.shares.get(3)).toBeCloseTo(0.6, 9);
    expect([...(middle?.shares.values() ?? [])].reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 9);
  });

  it('se déplace vue d’un os', () => {
    const shell = square();
    shell.move(new Matrix4().makeRotationZ(Math.PI / 2), (seen, _, rank) => {
      if (rank === 1) seen.x += 1;
    });
    // Un quart de tour : les x de l'os vont vers les y négatifs du corps.
    expect(shell.points[1]?.at.distanceTo(new Vector3(2, -1, 0))).toBeLessThan(1e-9);
    expect(shell.points[2]?.at.toArray()).toEqual([2, 2, 0]);
  });
});

describe('shellsOf', () => {
  it('sépare ce qui ne se touche pas, et soude ce que seules les normales séparaient', () => {
    const [one, two] = [new BoxGeometry(1, 1, 1), new BoxGeometry(1, 1, 1).translate(3, 0, 0)].map((geometry): Vertex[] =>
      Array.from({ length: 24 }, (_, rank) => ({
        at: new Vector3().fromBufferAttribute(geometry.getAttribute('position'), rank),
        normal: new Vector3().fromBufferAttribute(geometry.getAttribute('normal'), rank),
        shares: new Map([[0, 1]]),
      })),
    );
    const corners = [...(new BoxGeometry().index?.array ?? [])];
    const shells = shellsOf([...(one ?? []), ...(two ?? [])], [...corners, ...corners.map((corner) => corner + 24)]);
    expect(shells.map(({ shell }) => shell.points.length)).toEqual([8, 8]);
    expect(shells.map(({ ranks }) => ranks)).toEqual([[...Array(12).keys()], [...Array(12).keys()].map((rank) => rank + 12)]);
    expect(shells[0]?.shell.rim.size).toBe(0);
  });
});

describe('volumeOf', () => {
  /** Une main dont la peau est une boule autour de la base du pouce ; ses os ont le dos de la main du côté des y. */
  const hand = (): Glb => {
    const bones = { wrist: [0, 0, 0], 'thumb-metacarpal': [0.02, 0, -0.03], 'thumb-phalanx-proximal': [0.02, 0, -0.06], 'middle-finger-metacarpal': [0, 0, -0.02], 'middle-finger-phalanx-proximal': [0, 0, -0.08] };
    const { points, corners } = shapeOf(new SphereGeometry(0.01, 24, 16), new Vector3(0.02, 0, -0.03));
    const rows = [
      Object.values(bones).map((at) => new Matrix4().setPosition(new Vector3(...at).negate()).toArray()),
      points.map((point) => point.toArray()),
      corners.map((corner) => [corner]),
    ];
    const model = {
      nodes: Object.keys(bones).map((name) => ({ name })),
      skins: [{ inverseBindMatrices: 0, joints: Object.keys(bones).map((_, rank) => rank) }],
      meshes: [{ name: 'hand', primitives: [{ attributes: { POSITION: 1 }, indices: 2, material: 0 }] }],
    } as unknown as Model;
    return { model, rowsOf: (rank) => rows[rank] ?? [] };
  };

  it('amène la main sur celle du modèle, vue de son pouce et vue de son poignet', () => {
    const { thumb, hand: palm } = volumeOf(hand(), rig, 'R');
    // Vue du pouce, la boule grossit de côté, et s'allonge comme l'os : quatre centimètres au lieu de trois.
    expect(thumb.reach(new Vector3(), Z)).toBeCloseTo(0.01282, 4);
    expect(thumb.reach(new Vector3(), Y)).toBeCloseTo(0.0133, 3);
    // Vue du poignet, elle grossit comme la paume, jusqu'à la base du majeur : onze centimètres au lieu de huit.
    const size = Math.hypot(0.1119, 0.0048) / 0.08;
    const y = (0.03 * size) / Math.hypot(1, 0.0048 / 0.1119);
    const side = palm.reach(new Vector3(0, y, 0), Z) + palm.reach(new Vector3(0, y, 0), Z.clone().negate());
    expect(side).toBeGreaterThan(0.02 * size);
  });
});

describe('withPalms', () => {
  const ball = (at: Vector3, shares: Record<string, number>, from: number): { vertices: Vertex[]; corners: number[] } => {
    const { points, corners } = shapeOf(new IcosahedronGeometry(0.03, 2), at);
    const led = new Map(Object.entries(shares).map(([bone, share]) => [rig.rank(bone), share]));
    return { vertices: points.map((point) => ({ at: point, normal: point.clone().sub(at).normalize(), shares: led })), corners: corners.map((corner) => corner + from) };
  };
  const round = (radius: number) => {
    const { points, corners } = shapeOf(new IcosahedronGeometry(radius, 3), new Vector3(0, 0.02, 0));
    return new Surface(points, corners);
  };

  it('coupe chaque paume en seize et la gonfle vers le volume donné, sans toucher au reste', () => {
    const parts: { vertices: Vertex[]; corners: number[] }[] = [];
    for (const [bone, other] of [['hand.L', 'thumb.01.L'], ['hand.R', 'thumb.01.R'], ['spine', 'spine']] as const) {
      const at = new Vector3(0, 0.02, 0).applyMatrix4(rig.outwardOf(other));
      parts.push(ball(at, bone === other ? { spine: 1 } : { [bone]: 0.4, [other]: 0.6 }, parts.flatMap(({ vertices }) => vertices).length));
    }
    const [vertices, corners] = [parts.flatMap((part) => part.vertices), parts.flatMap((part) => part.corners)];
    const volume = { thumb: round(0.036), hand: round(0.036) };
    const all = withPalms(vertices, corners, rig, { L: volume, R: volume });

    const own = parts[2];
    expect(all.corners).toHaveLength((own?.corners.length ?? NaN) * (1 + 2 * 16));
    expect(all.corners.slice(0, own?.corners.length)).toEqual(own?.corners);
    expect(all.vertices.slice(0, vertices.length)).toEqual(vertices);
    for (const [rank, mark] of [[0, 'L'], [1, 'R']] as const) {
      const start = own?.corners.length ?? NaN;
      const palm = all.corners.slice(start + rank * 16 * start, start + (rank + 1) * 16 * start).map((corner) => all.vertices[corner]);
      const inward = rig.inwardOf(`thumb.01.${mark}`);
      const wide = Math.max(...palm.map((vertex) => {
        const { x, z } = (vertex?.at.clone() ?? new Vector3()).applyMatrix4(inward);
        return Math.hypot(x, z);
      }));
      expect(wide, mark).toBeGreaterThan(0.0315);
      expect(wide, mark).toBeLessThan(0.0385);
      expect(palm.every((vertex) => Math.abs((vertex?.normal.length() ?? 0) - 1) < 1e-9)).toBe(true);
    }
  });

  it('refuse une peau sans paume', () => {
    const { vertices, corners } = ball(new Vector3(), { spine: 1 }, 0);
    const volume = { thumb: round(0.03), hand: round(0.03) };
    expect(() => withPalms(vertices, corners, rig, { L: volume, R: volume })).toThrow('absent du modèle : paume L');
  });
});
