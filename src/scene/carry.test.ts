import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { type Carry, carryPose, carrySeconds } from './carry';

const carry: Carry = {
  from: new Vector3(0.1, 0.02, -0.3),
  to: new Vector3(-0.2, 0.02, 0.1),
  lift: 0.06,
  scaleFrom: 1,
  scaleTo: 1,
};
const moments = Array.from({ length: 101 }, (_, index) => index / 100);

describe('carryPose', () => {
  it('part et arrive exactement aux deux bouts', () => {
    expect(carryPose(carry, 0).position).toEqual(carry.from);
    expect(carryPose(carry, 1).position).toEqual(carry.to);
  });

  it('soulève la pièce avant de l’avancer, et la pose après', () => {
    for (const [progress, end] of [[0.15, carry.from], [0.85, carry.to]] as const) {
      const { position } = carryPose(carry, progress);

      expect(position.x).toBe(end.x);
      expect(position.z).toBe(end.z);
      expect(position.y).toBeCloseTo(end.y + 0.5 * carry.lift, 6);
    }
  });

  it('va tout droit vu de dessus, sans revenir en arrière', () => {
    const travelled = moments.map((progress) => {
      const { x, z } = carryPose(carry, progress).position;
      expect((x - 0.1) / -0.3).toBeCloseTo((z + 0.3) / 0.4, 9);
      return (x - 0.1) / -0.3;
    });

    expect(travelled).toEqual([...travelled].sort((a, b) => a - b));
    expect(travelled[50]).toBeCloseTo(0.5, 9);
  });

  it('suit un arc, le plus haut au milieu, au-dessus de la hauteur demandée', () => {
    const heights = moments.map((progress) => carryPose(carry, progress).position.y);

    expect(Math.max(...heights)).toBe(heights[50]);
    expect(heights[50]).toBeCloseTo(0.02 + carry.lift + 0.08 * 0.5, 9);
    for (const height of heights.slice(30, 71)) {
      expect(height).toBeGreaterThanOrEqual(0.02 + carry.lift);
    }
  });

  it('garde sa taille à une pièce qui reste, et change celle qui entre ou qui sort', () => {
    const scales = (ends: Partial<Carry>) =>
      moments.map((progress) => carryPose({ ...carry, ...ends }, progress).scale);
    const entering = scales({ scaleFrom: 0 });
    const leaving = scales({ scaleTo: 0 });

    expect(new Set(scales({}))).toEqual(new Set([1]));
    expect([entering[0], entering[15], entering[30], entering[100]]).toEqual([0, 0.5, 1, 1]);
    expect([leaving[0], leaving[70], leaving[100]]).toEqual([1, 1, 0]);
    expect(leaving[85]).toBeCloseTo(0.5, 9);
  });
});

describe('carrySeconds', () => {
  it('dure plus longtemps quand la pièce va plus loin, ou plus haut', () => {
    const near = { ...carry, to: new Vector3(0.1, 0.02, -0.245) };

    expect(carrySeconds(near)).toBeCloseTo(0.35 + 1.4 * (0.055 + 0.12), 9);
    expect(carrySeconds(carry)).toBeCloseTo(0.35 + 1.4 * (0.5 + 0.12), 9);
    expect(carrySeconds({ ...near, lift: 0.1 })).toBeGreaterThan(carrySeconds(near));
  });
});
