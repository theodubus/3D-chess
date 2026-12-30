import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { Body, type Posture } from './body';
import { EASY, HOLDS, between, handAt, touch, turned } from './grasp';
import { createPieceGeometry } from './piece-shapes';
import { depthIn, profileOf } from './profile';
import { REST } from './seat';
import { TABLE } from './table';

const body = new Body(await loadPlayerModel(), {});
const posture: Posture = { ...REST, lean: 10, gaze: new Vector3(0, 0.76, 0), breath: 0 };
const GRIP = new Vector3(0.03, 0.8, 0.03);

/** Où pointent les doigts, puis le dos de la main. */
function axes(turn: Quaternion): [ahead: Vector3, up: Vector3] {
  return [new Vector3(0, 0, -1).applyQuaternion(turn), new Vector3(0, 1, 0).applyQuaternion(turn)];
}

describe('turned', () => {
  it('tourne vers la gauche, puis plonge, puis penche', () => {
    const [ahead] = axes(turned(Math.PI / 2, 0));
    expect(ahead.distanceTo(new Vector3(-1, 0, 0))).toBeLessThan(1e-12);
    const [down, up] = axes(turned(0, 0.3));
    expect(down.y).toBeCloseTo(-Math.sin(0.3), 12);
    expect(up.z).toBeCloseTo(-Math.sin(0.3), 12);
    expect(axes(turned(0, 0, 0.2))[1].x).toBeCloseTo(-Math.sin(0.2), 12);
  });
});

describe('handAt', () => {
  it('pince là où on le dit, les doigts fermés sur la pièce', () => {
    const hand = handAt('right', GRIP, EASY, 0.01);
    expect(hand).toMatchObject({ grip: GRIP, flat: 0, open: 0, held: 0.01, elbow: EASY.elbow });
    expect(handAt('right', GRIP, EASY, 0.01, 0.7).open).toBe(0.7);
  });

  it('vise depuis l’épaule de sa main, et la gauche est le reflet de la droite', () => {
    const [far] = axes(handAt('right', new Vector3(-0.19, 0.8, 0), EASY, 0).turn);
    const [near] = axes(handAt('right', new Vector3(0.16, 0.8, 0), EASY, 0).turn);
    expect(far.x).toBeLessThan(-0.2);
    expect(near.x).toBeCloseTo(0, 12);

    const grasp = { dive: 0.9, yaw: 0.35, elbow: 0 };
    const [right] = axes(handAt('right', new Vector3(0.1, 0.8, 0), grasp, 0).turn);
    const [left] = axes(handAt('left', new Vector3(-0.1, 0.8, 0), grasp, 0).turn);
    expect(left.x).toBeCloseTo(-right.x, 12);
    expect(left.y).toBeCloseTo(right.y, 12);
    expect(right.y).toBeCloseTo(-Math.sin(0.9), 12);
  });
});

describe('HOLDS', () => {
  it('tient chaque pièce par un endroit où les doigts la touchent sans y entrer', () => {
    for (const type of ['p', 'n', 'b', 'r', 'q', 'k'] as const) {
      const { height, radius } = HOLDS[type];
      const profile = profileOf(createPieceGeometry(type));
      const grip = new Vector3(0.03, 0.76 + height, 0.03);
      const deepest = (held: number) => {
        let depth = 0;
        body.pose({ ...posture, right: handAt('right', grip, EASY, held) });
        body.feel('right', ({ x, y, z }) => {
          depth = Math.max(depth, depthIn(profile, x - grip.x, y - 0.76, z - grip.z));
        });
        return depth;
      };
      expect(height).toBeLessThan(profile.height);
      expect(deepest(radius)).toBeLessThan(0.002);
      expect(deepest(radius - 0.006)).toBeGreaterThan(0.001);
    }
  });
});

describe('touch', () => {
  it('ajoute ce dont chaque point de la peau est enfoncé, et ne regarde pas plus haut que les pièces', () => {
    const hand = { ...posture, right: handAt('right', GRIP, EASY, 0.01) };
    let highest = 0;
    let points = 0;
    const sum = touch(body, hand, 'right', ({ y }) => {
      highest = Math.max(highest, y);
      points += 1;
      return 0.001;
    });

    expect(points).toBeGreaterThan(100);
    expect(sum).toBeCloseTo(points * 0.001, 9);
    expect(highest).toBeLessThan(TABLE.height + 0.35);
    expect(touch(body, { ...posture, right: handAt('right', GRIP.clone().setY(1.2), EASY, 0.01) }, 'right', () => 1)).toBe(0);
  });
});

describe('touch, avec ce qui n’est pas sur la table', () => {
  const raised = { ...posture, right: handAt('right', GRIP.clone().setY(1.2), EASY, 0.01) };

  it('compte aussi un bras ou un tronc, à toute hauteur, et le plus profond des deux à chaque point', () => {
    const everywhere = { near: () => true, depth: () => 0.002 };
    const one = touch(body, raised, 'right', () => 0, Infinity, [everywhere]);
    expect(one).toBeGreaterThan(0.2);
    expect(touch(body, raised, 'right', () => 1, Infinity, [everywhere, { near: () => true, depth: () => 0.001 }])).toBeCloseTo(one, 9);
  });

  it('ne regarde pas ce que la boule de l’os dit loin, et s’arrête dès qu’il y en a assez', () => {
    let asked = 0;
    const depth = () => {
      asked += 1;
      return 0.01;
    };
    expect(touch(body, raised, 'right', () => 0, Infinity, [{ near: () => false, depth }])).toBe(0);
    expect(asked).toBe(0);
    expect(touch(body, raised, 'right', () => 0, 0, [{ near: () => true, depth }])).toBeCloseTo(0.01, 12);
    expect(asked).toBe(1);
  });
});

describe('between', () => {
  it('va d’une posture à l’autre, tout ensemble', () => {
    const from = handAt('right', new Vector3(0, 1, 0), { dive: 0, yaw: 0, elbow: -1 }, 0.01, 1);
    const to = { ...from, grip: new Vector3(0.2, 1, 0), turn: turned(1, 0), flat: 1, open: 0, held: 0.02, elbow: 0 };
    const middle = between(from, to, 0.25);

    expect(middle.grip.x).toBeCloseTo(0.05, 12);
    expect(middle).toMatchObject({ flat: 0.25, open: 0.75, held: 0.0125, elbow: -0.75 });
    expect(middle.turn.angleTo(from.turn)).toBeCloseTo(0.25 * to.turn.angleTo(from.turn), 9);
    expect(from.grip.x).toBe(0);
  });
});
