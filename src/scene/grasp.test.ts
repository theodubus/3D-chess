import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { Body, type Posture } from './body';
import { EASY, type Grasp, HOLDS, type Trial, between, chooseGrasp, handAt, pickGrasp, seekGrasp, touch, turned } from './grasp';
import { finish } from './search';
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

describe('chooseGrasp', () => {
  const at = (grasp: Grasp) => handAt('right', GRIP, grasp, 0.01);

  it('garde la prise la plus naturelle quand rien ne gêne', () => {
    expect(chooseGrasp(body, posture, 'right', [at], () => 0)).toEqual(EASY);
  });

  it('en change pour ne rien toucher, d’aussi peu que possible', () => {
    // Un mur devant la main : elle doit tourner ou plonger.
    const wall = ({ y, z }: Vector3) => (y < 0.9 && z < GRIP.z - 0.03 ? 0.01 : 0);
    const grasp = chooseGrasp(body, posture, 'right', [at], wall);

    expect(grasp).not.toEqual(EASY);
    expect(touch(body, { ...posture, right: at(EASY) }, 'right', wall)).toBeGreaterThan(0);
    expect(touch(body, { ...posture, right: at(grasp) }, 'right', wall)).toBe(0);
  });

  it('tient compte de ce qui entoure la main à chaque endroit, et de ce qu’il reste à essayer ensuite', () => {
    const wall = ({ y, z }: Vector3) => (y < 0.9 && z < GRIP.z - 0.03 ? 0.01 : 0);
    const free = { posture, depth: () => 0, others: [] };
    const places: number[] = [];
    const grasp = chooseGrasp(body, posture, 'right', [at, at], () => 1, {
      around: (place) => {
        places.push(place);
        return place === 1 ? { ...free, depth: wall } : free;
      },
    });
    expect(places).toEqual([0, 1]);
    expect(touch(body, { ...posture, right: at(grasp) }, 'right', wall)).toBe(0);
    // Le dernier essai refuse ce qui passait.
    const last: Trial = ({ yaw }) => (yaw === 0 ? 1 : 0);
    expect(chooseGrasp(body, posture, 'right', [at], () => 0, { last }).yaw).not.toBe(0);
  });

  it('cherche aussi par petits bouts, jusque dans un dernier essai qui en demande plusieurs', () => {
    const last = function* ({ yaw }: Grasp) {
      yield;
      yield;
      return yaw === 0 ? 1 : 0;
    };
    const search = seekGrasp(body, posture, 'right', [at], () => 0, { last });
    let tries = 0;
    let found = search.next();
    for (; !found.done; found = search.next()) tries += 1;
    expect(tries).toBeGreaterThanOrEqual(8);
    expect(found.value.yaw).not.toBe(0);
    expect(finish(seekGrasp(body, posture, 'right', [at], () => 0, { last }))).toEqual(found.value);
  });

  it('prend celle qui touche le moins quand toutes touchent, à tous les endroits ensemble', () => {
    const everywhere = ({ x }: Vector3) => 0.01 + Math.max(0, x);
    const other = (grasp: Grasp) => handAt('right', GRIP.clone().setZ(0.1), grasp, 0.01);
    const total = (grasp: Grasp) =>
      [at, other].reduce((sum, hand) => sum + touch(body, { ...posture, right: hand(grasp) }, 'right', everywhere), 0);
    const best = total(chooseGrasp(body, posture, 'right', [at, other], everywhere));

    for (const dive of [0.45, 0.7, 0.95, 1.2, 1.45]) {
      for (const yaw of [0, 0.7, -0.7]) expect(best).toBeLessThanOrEqual(total({ dive, yaw, elbow: EASY.elbow }));
    }
  });
});

describe('pickGrasp', () => {
  /** Un endroit où chaque prise touche d'autant qu'elle plonge peu ; `seen` les note. */
  const shallow = (seen: Grasp[] = []): Trial => (grasp) => {
    seen.push(grasp);
    return Math.max(0, 1 - grasp.dive);
  };

  it('garde la prise la plus naturelle si elle passe partout', () => {
    expect(pickGrasp([() => 0])).toEqual(EASY);
  });

  it('en change d’aussi peu que possible pour passer partout', () => {
    const seen: Grasp[] = [];
    expect(pickGrasp([shallow(seen)])).toEqual({ ...EASY, dive: 1.2 });
    expect(seen[0]).toEqual(EASY);
    const straight: Trial = ({ yaw }) => (yaw > 0.3 ? 0 : 1);
    expect(pickGrasp([shallow(), () => 0, () => 0, straight])).toEqual({ ...EASY, dive: 1.2, yaw: 0.35 });
  });

  it('prend la moins mauvaise quand aucune ne passe', () => {
    const deep: Trial = ({ dive }) => 0.1 + Math.abs(dive - 1.2);
    const wide: Trial = ({ yaw }) => 0.1 + Math.abs(yaw + 0.7);
    expect(pickGrasp([deep, () => 0, () => 0, wide])).toMatchObject({ dive: 1.2 });
    expect(pickGrasp([deep, wide])).toMatchObject({ dive: 1.2, yaw: -0.7 });
  });

  it('dit à chaque endroit au-delà de quoi la prise ne vaut plus rien, et cesse alors d’en compter', () => {
    const asked: number[] = [];
    pickGrasp([
      () => 0.4,
      (_, enough) => {
        asked.push(enough);
        return 0.2;
      },
    ]);
    expect(Math.min(...asked)).toBeCloseTo(0.2, 9);
  });

  it('n’essaie pas sans fin une prise qui passe aux premiers endroits et se refuse ailleurs', () => {
    let tried = 0;
    const refused: Trial = ({ elbow }) => {
      tried += 1;
      return 1 + Math.abs(elbow);
    };
    expect(pickGrasp([() => 0, () => 0, () => 0, refused]).elbow).toBe(0);
    expect(tried).toBeLessThan(40);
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
