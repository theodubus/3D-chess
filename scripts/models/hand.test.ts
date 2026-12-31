import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { placedBone, resized, valueAt, widened } from './hand.ts';
import { BONE, madeUpRig, vertexOn } from './made-up-rig.ts';

const rig = madeUpRig();
const HANDS = ['L', 'R'] as const;

/** En millimètres, au millième. */
function millimeters(at: Vector3): number[] {
  return at.toArray().map((value) => Math.round(value * 1e6) / 1000 + 0);
}

describe('Rig', () => {
  it('dit où part un os vu d’un autre, et refuse celui qu’il n’a pas', () => {
    expect(millimeters(rig.seen('f_index.02.L', 'hand.L'))).toEqual([0, 150, 28]);
    expect(millimeters(rig.seen('hand.L', 'hand.R'))).toEqual([1000, 0, 0]);
    expect(rig.names[rig.rank('spine')]).toBe('spine');
    expect(() => rig.rank('tail')).toThrow('absent du modèle : tail');
  });
});

describe('valueAt', () => {
  it('va tout droit d’une mesure à l’autre, et ne change plus au-delà', () => {
    const profile = [[10, 1], [20, 3], [40, 2]] as const;
    expect([0, 10, 15, 20, 30, 40, 90].map((at) => valueAt(profile, at))).toEqual([1, 1, 2, 3, 2.5, 2, 2]);
    expect(valueAt([], 5)).toBe(1);
  });
});

describe('widened', () => {
  const widen = widened(rig);

  it('élargit les phalanges du pouce vers le dos de la main et vers l’ongle, jamais vers la paume ni la pulpe', () => {
    for (const mark of HANDS) {
      const bone = `thumb.02.${mark}`;
      const back = mark === 'R' ? -1 : 1;
      const on = (x: number, z: number) => widen(vertexOn(rig, { [bone]: 1 }, new Vector3(x, 0.045, z))).at.applyMatrix4(rig.inwardOf(bone));
      expect(millimeters(on(0.01 * back, 0.01))).toEqual([15 * back, 37, 10]);
      expect(millimeters(on(-0.01 * back, -0.01))).toEqual([-10 * back, 37, -15]);
    }
  });

  it('recule les anneaux, pas les bouts, et chaque os à la mesure de son poids', () => {
    const along = (bone: string, y: number, share = 1) =>
      millimeters(widen(vertexOn(rig, { [`${bone}.R`]: share, spine: 1 - share }, new Vector3(0, y, 0))).at.applyMatrix4(rig.inwardOf(`${bone}.R`)))[1];
    expect(along('thumb.01', 0)).toBe(0);
    expect(along('thumb.01', 0.044)).toBeCloseTo(31.7, 6);
    expect(along('thumb.01', 0.044, 0.5)).toBeCloseTo(37.85, 6);
    expect(along('thumb.03', 0.033)).toBe(33);
  });

  it('redresse la normale d’une surface élargie, et laisse les autres doigts tels quels', () => {
    const slanted = new Vector3(-1, 0, 1).normalize();
    const { normal } = widen(vertexOn(rig, { 'thumb.03.R': 1 }, new Vector3(-0.01, 0.005, 0.01), slanted));
    expect(normal.length()).toBeCloseTo(1, 9);
    expect(-normal.x / normal.z).toBeCloseTo(1 / 1.4786, 3);
    const index = vertexOn(rig, { 'f_index.02.R': 1 }, new Vector3(0.01, 0.02, 0.01));
    expect(widen(index)).toEqual(index);
  });
});

describe('placedBone', () => {
  it('déplace la base d’un doigt, d’une main à l’autre comme dans un miroir, et raccourcit ses os', () => {
    const start = new Vector3(0.01, 0.1, 0.02);
    expect(millimeters(placedBone('f_pinky.01.R', start))).toEqual([5, 92, 17]);
    expect(millimeters(placedBone('f_pinky.01.L', start))).toEqual([15, 92, 17]);
    expect(millimeters(placedBone('f_pinky.03.L', start))).toEqual([8.4, 84, 16.8]);
    // Le premier os du pouce s'allonge ; c'est d'où part le deuxième.
    expect(millimeters(placedBone('thumb.02.R', start))).toEqual([10.8, 108, 21.6]);
    expect(millimeters(placedBone('thumb.03.R', start))).toEqual([7.5, 75, 15]);
    expect(placedBone('spine', start)).toEqual(start);
  });
});

describe('resized', () => {
  const { rig: after, skin } = resized(rig);

  it('met les os là où `placedBone` les met dans leur parent', () => {
    for (const mark of HANDS) {
      for (const finger of ['thumb', 'f_index', 'f_middle', 'f_ring', 'f_pinky']) {
        for (const [bone, parent] of [['01', `hand.${mark}`], ['02', `${finger}.01.${mark}`], ['03', `${finger}.02.${mark}`]] as const) {
          const name = `${finger}.${bone}.${mark}`;
          expect(after.seen(name, parent).distanceTo(placedBone(name, rig.seen(name, parent))), name).toBeLessThan(1e-9);
        }
      }
    }
    expect(after.inwardOf('spine')).toEqual(rig.inwardOf('spine'));
  });

  it('étire la peau d’un doigt entre ses deux bouts, qui gardent leur forme', () => {
    const along = (bone: string, y: number) => {
      const name = `${bone}.L`;
      return millimeters(skin(vertexOn(rig, { [name]: 1 }, new Vector3(0.005, y, 0))).at.applyMatrix4(after.inwardOf(name)));
    };
    const less = 0.16 * 1000 * BONE;
    expect(along('f_pinky.01', 0.008)).toEqual([5, 8, 0]);
    expect(along('f_pinky.01', 0.02)).toEqual([5, 20 - less / 2, 0]);
    expect(along('f_pinky.01', 0.035)).toEqual([5, 35 - less, 0]);
    expect(along('f_pinky.03', 0.0294)[1]).toBeCloseTo(29.4 * 0.84, 6);
    expect(along('f_middle.03', 0.03)).toEqual([5, 30, 0]);
  });

  it('mène le bord de la paume avec la base des doigts, et laisse le poignet', () => {
    const moved = (mark: 'L' | 'R', y: number, z: number) => {
      const vertex = vertexOn(rig, { [`hand.${mark}`]: 1 }, new Vector3(0, y, z));
      return millimeters(skin(vertex).at.sub(vertex.at));
    };
    expect(moved('R', 0.1, 0.028)).toEqual([-4, -2, 1]);
    expect(moved('L', 0.1, 0.028)).toEqual([4, -2, 1]);
    expect(moved('R', 0.1, -0.06)).toEqual([-5, -8, -3]);
    expect(moved('R', 0.075, -0.038)).toEqual([-2.5, -4, -1.5]);
    // À mi-chemin de l'annulaire et du petit doigt.
    expect(moved('R', 0.1, -0.027)).toEqual([-3, -6.5, -2.5]);
    expect(moved('R', 0.05, 0.028)).toEqual([0, 0, 0]);
  });

  it('retient la racine du pouce près du poignet', () => {
    const moved = (y: number) => {
      const vertex = vertexOn(rig, { 'thumb.01.R': 1 }, new Vector3(0, y - 0.03, 0));
      return millimeters(skin(vertex).at.sub(vertex.at));
    };
    expect(moved(0.01)).toEqual([0, 0, 0]);
    expect(moved(0.038)[2]).toBeCloseTo((4 * 26) / 35, 2);
  });
});
