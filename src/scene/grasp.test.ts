import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { Body, type Posture } from './body';
import { type Depth, EASY, HOLDS, between, deepest, handAt, touch, touchOf, turned } from './grasp';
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

describe('handAt, quand le corps aide', () => {
  it('bascule la main vers son pouce, de chaque côté, et tourne le buste comme on le demande', () => {
    const grasp = { dive: 0, yaw: 0, elbow: 0, roll: 0.4, bow: 12, twist: -0.3 };
    const right = handAt('right', new Vector3(0.16, 0.8, 0), grasp, 0);
    const left = handAt('left', new Vector3(-0.16, 0.8, 0), grasp, 0);
    // Le dos de la main part du côté du pouce : à gauche pour la droite.
    expect(axes(right.turn)[1].x).toBeCloseTo(-Math.sin(0.4), 12);
    expect(axes(left.turn)[1].x).toBeCloseTo(Math.sin(0.4), 12);
    expect([right.twist, left.twist]).toEqual([-0.3, -0.3]);
    expect(handAt('right', GRIP, EASY, 0).twist).toBe(0);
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

describe('touchOf', () => {
  it('compte à part ce que la main traverse, où que soit le coude', () => {
    const at = (elbow: number) => ({ ...posture, right: handAt('right', GRIP, { ...EASY, elbow }, 0.01) });
    const everywhere: Depth = () => 0.001;
    const [low, high] = [touchOf(body, at(-0.35), 'right', everywhere), touchOf(body, at(0.35), 'right', everywhere)];
    expect(low.sum).toBeGreaterThan(low.hand);
    expect(low.sum).toBe(touch(body, at(-0.35), 'right', everywhere));
    // Le coude ne déplace que l'avant-bras.
    expect(high.hand).toBeCloseTo(low.hand, 12);
    expect(low.hand).toBeGreaterThan(0.05);
  });

  it('dit de la main ce qu’elle en sait, quand il y en a assez avant l’avant-bras', () => {
    const { sum, hand } = touchOf(body, { ...posture, right: handAt('right', GRIP, EASY, 0.01) }, 'right', () => 0.001, 0.005);
    expect(sum).toBeCloseTo(0.006, 9);
    expect(hand).toBe(sum);
  });

  it('ne regarde pas la peau d’un os que ces choses disent loin d’elles', () => {
    let asked = 0;
    const far = Object.assign(() => (asked += 1), { near: () => false });
    expect(touchOf(body, { ...posture, right: handAt('right', GRIP, EASY, 0.01) }, 'right', far)).toEqual({ sum: 0, hand: 0 });
    expect(asked).toBe(0);
  });
});

describe('deepest', () => {
  const ball = new Vector3();
  const thing = (depth: number, near?: boolean): Depth => Object.assign(() => depth, near === undefined ? {} : { near: () => near });

  it('rend la plus profonde des choses, et rien s’il n’y en a pas', () => {
    expect(deepest(thing(0.001), thing(0.004), thing(0.002))(ball)).toBe(0.004);
    expect(deepest()(ball)).toBe(0);
  });

  it('touche peut-être une boule si l’une d’elles la touche peut-être, ou n’en dit rien', () => {
    expect(deepest(thing(1, false), thing(1, false)).near?.(ball, 1)).toBe(false);
    expect(deepest(thing(1, false), thing(1, true)).near?.(ball, 1)).toBe(true);
    expect(deepest(thing(1, false), thing(1)).near?.(ball, 1)).toBe(true);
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
    // Une posture qui ne tourne pas le buste le laisse droit.
    expect(between({ ...from, twist: 0.4 }, { ...to, twist: undefined }, 0.25).twist).toBeCloseTo(0.3, 12);
  });
});
