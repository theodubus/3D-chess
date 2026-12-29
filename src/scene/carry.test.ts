import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../game/steps';
import { type Carry, carryPose, carrySeconds, carrySteps, planCarry } from './carry';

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

  it('soulève la pièce en l’avançant, et la pose de même', () => {
    for (const [progress, end] of [[0.25, carry.from], [0.75, carry.to]] as const) {
      const { position } = carryPose(carry, progress);
      const gone = position.clone().sub(end).setY(0).length();

      expect(position.y).toBeCloseTo(end.y + 0.5 * carry.lift, 9);
      expect(gone).toBeGreaterThan(0.05 * 0.5);
      expect(gone).toBeLessThan(0.25 * 0.5);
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

  it('suit un seul arc, jusqu’à la hauteur demandée, au milieu', () => {
    const heights = moments.map((progress) => carryPose(carry, progress).position.y);
    const climbing = heights.slice(0, 51);

    expect(climbing).toEqual([...climbing].sort((a, b) => a - b));
    expect(heights[50]).toBeCloseTo(0.02 + carry.lift, 9);
    for (const [index, height] of heights.entries()) {
      expect(height).toBeCloseTo(heights[100 - index] ?? NaN, 9);
    }
  });

  it('monte et descend plus vite si on le demande, chacun de son côté', () => {
    const heights = (ends: Partial<Carry>) =>
      moments.map((progress) => carryPose({ ...carry, ...ends }, progress).position.y);
    const arc = heights({});
    const hasty = heights({ rise: 0.2 });

    expect(hasty[20]).toBeCloseTo(0.02 + carry.lift, 9);
    expect(hasty[50]).toBeCloseTo(0.02 + carry.lift, 9);
    expect(hasty.slice(50)).toEqual(arc.slice(50));
    expect(heights({ fall: 0.2 })).toEqual(
      hasty.toReversed().map((height) => expect.closeTo(height, 9) as number),
    );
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

describe('carrySteps', () => {
  it('compte des pas entiers, assez pour toute la durée', () => {
    expect(carrySteps(carry)).toBe(Math.ceil(carrySeconds(carry) / STEP_SECONDS));
    expect(Number.isInteger(carrySteps(carry))).toBe(true);
  });
});

describe('planCarry', () => {
  const from = new Vector3(0, 0.02, 0);
  const to = new Vector3(0.3, 0.02, 0);
  /** Un mur de cette hauteur, entre ces deux endroits du trajet, posé sur l'échiquier. */
  const wall = (start: number, end: number, height: number) => (at: Vector3) =>
    at.x > start && at.x < end ? 0.02 + height : 0.02;
  /** De combien la pièce passe au-dessus de ce qu'elle survole, au plus juste, à chaque pas. */
  const margin = (plan: Carry, topAt: (at: Vector3) => number) => {
    const steps = carrySteps(plan);
    return Math.min(
      ...Array.from({ length: steps + 1 }, (_, step) => {
        const { position } = carryPose(plan, step / steps);
        return position.y - topAt(position);
      }),
    );
  };

  it('reste au ras de l’échiquier quand rien ne barre le chemin, en un seul arc', () => {
    const plan = planCarry(from, to, () => 0.02);

    expect(plan).toMatchObject({ from, to, rise: 0.5, fall: 0.5, scaleFrom: 1, scaleTo: 1 });
    expect(plan.lift).toBeCloseTo(0.008, 9);
  });

  it('passe juste au-dessus de ce qui barre le chemin, sans s’élever davantage', () => {
    const topAt = wall(0.12, 0.18, 0.05);
    const plan = planCarry(from, to, topAt);

    expect(plan.lift).toBeCloseTo(0.058, 9);
    expect(plan).toMatchObject({ rise: 0.5, fall: 0.5 });
    expect(margin(plan, topAt)).toBeGreaterThanOrEqual(0);
  });

  it.each([
    ['départ', 0.01, 0.05, 'rise', 'fall'],
    ['arrivée', 0.25, 0.29, 'fall', 'rise'],
  ] as const)('se presse seulement du côté où l’obstacle est tout près : %s', (_, start, end, near, far) => {
    const topAt = wall(start, end, 0.05);
    const plan = planCarry(from, to, topAt);

    expect(plan[near]).toBeLessThan(0.3);
    expect(plan[near]).toBeGreaterThan(0.1);
    expect(plan[far]).toBe(0.5);
    expect(margin(plan, topAt)).toBeGreaterThanOrEqual(0);
  });

  it('descend de l’échiquier sur la table sans en toucher le bord', () => {
    const table = new Vector3(0.3, 0, 0);
    const topAt = (at: Vector3) => (at.x < 0.28 ? 0.02 : 0);
    const plan = planCarry(from, table, topAt);

    expect(margin(plan, topAt)).toBeGreaterThanOrEqual(0);
    expect(carryPose(plan, 1).position).toEqual(table);
  });

  it('ne tourne pas sans fin devant un obstacle qui touche déjà la pièce', () => {
    const plan = planCarry(from, to, () => 0.1);

    expect(plan.rise).toBeGreaterThan(0);
    expect(plan.fall).toBeGreaterThan(0);
    expect(plan.lift).toBeCloseTo(0.088, 9);
  });
});
