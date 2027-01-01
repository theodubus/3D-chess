import { Path, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../game/steps';
import {
  type Carry,
  EVERY,
  type Exit,
  type Extent,
  HAND,
  HAND_LIMITS,
  carryPath,
  carryPose,
  carrySeconds,
  carrySteps,
  evened,
  planCarry,
  planExit,
  wayBehind,
} from './carry';

const carry: Carry = {
  from: new Vector3(0.1, 0.02, -0.3),
  to: new Vector3(-0.2, 0.02, 0.1),
  lift: 0.06,
  scaleFrom: 1,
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

  it('garde sa taille à une pièce, et fait apparaître celle qui entre', () => {
    const scales = (ends: Partial<Carry>) =>
      moments.map((progress) => carryPose({ ...carry, ...ends }, progress).scale);
    const entering = scales({ scaleFrom: 0 });

    expect(new Set(scales({}))).toEqual(new Set([1]));
    expect([entering[0], entering[15], entering[30], entering[100]]).toEqual([0, 0.5, 1, 1]);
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

describe('la main qui porte la pièce', () => {
  it('donne au geste son temps de saisie, et sa vitesse au seul trajet', () => {
    const hand = { clearance: 8, handling: 0.8, travel: 2 };

    expect(carrySeconds({ ...carry, hand: HAND })).toBe(carrySeconds(carry));
    expect(carrySeconds({ ...carry, hand })).toBeCloseTo(0.8 + 0.7 * (0.5 + 0.12), 9);
    expect(carryPath({ ...carry, hand })).toHaveLength(carrySteps({ ...carry, hand }) + 1);
  });

  it('ne se règle jamais jusqu’à frotter l’échiquier, et va d’abord comme avant de se régler', () => {
    expect(HAND).toEqual({ clearance: 8, handling: 0.35, travel: 1 });
    for (const name of ['clearance', 'handling', 'travel'] as const) {
      const [min, max] = HAND_LIMITS[name];
      expect(min, name).toBeGreaterThan(0);
      expect(HAND[name], name).toBeGreaterThan(min);
      expect(HAND[name], name).toBeLessThan(max);
    }
  });
});

describe('carrySteps', () => {
  it('compte des pas entiers, assez pour toute la durée', () => {
    expect(carrySteps(carry)).toBe(Math.ceil(carrySeconds(carry) / STEP_SECONDS));
    expect(Number.isInteger(carrySteps(carry))).toBe(true);
  });
});

describe('carryPath', () => {
  it('donne la place de la pièce à chaque pas, des deux bouts compris', () => {
    const path = carryPath(carry);
    const steps = carrySteps(carry);

    expect(path).toHaveLength(steps + 1);
    expect(path[0]).toEqual(carry.from);
    expect(path[40]).toEqual(carryPose(carry, 40 / steps).position);
    expect(path.at(-1)).toEqual(carry.to);
  });
});

/** De combien la pièce passe au-dessus de ce qu'elle survole, au plus juste, à chaque pas. */
function margin(plan: Carry, topAt: (at: Vector3) => number): number {
  return Math.min(...carryPath(plan).map((at) => at.y - topAt(at)));
}

describe('wayBehind', () => {
  const around = 0.04;
  // Les quatre roques : le roi, d'où part la tour et où elle va, et de quel côté est le bord.
  const castlings = [
    ['petit, blanc', 0.1375, 0.1925, 0.0825, 1],
    ['grand, blanc', -0.0825, -0.1925, -0.0275, 1],
    ['petit, noir', 0.1375, 0.1925, 0.0825, -1],
    ['grand, noir', -0.0825, -0.1925, -0.0275, -1],
    // Aucun roque ne va ainsi, mais le chemin ne dépend que du roi, pas du milieu de l'échiquier.
    ['à l’envers, blanc', 0.1375, 0.0825, 0.1925, 1],
  ] as const;
  const wayOf = (kingX: number, fromX: number, toX: number, side: number) => {
    const at = (x: number) => new Vector3(x, 0.02, side * 0.1925);
    const way = wayBehind(at(kingX), at(fromX), at(toX), around);
    const points = Array.from({ length: 501 }, (_, index) => way.getPoint(index / 500));
    return { way, points, fromKing: points.map(({ x, y }) => Math.hypot(x - kingX, y - side * 0.1925)) };
  };

  it.each(castlings)('contourne le roi par derrière, sans s’en approcher davantage : roque %s', (_, kingX, fromX, toX, side) => {
    const { points, fromKing } = wayOf(kingX, fromX, toX, side);

    expect(points[0]?.toArray()).toEqual([fromX, side * 0.1925]);
    expect(points.at(-1)?.toArray()).toEqual([toX, side * 0.1925]);
    expect(Math.min(...fromKing)).toBeCloseTo(around, 6);
    // Au plus loin de la rangée, la tour est tout juste derrière le roi.
    const depths = points.map(({ y }) => side * y - 0.1925);
    expect(Math.min(...depths)).toBeCloseTo(0, 9);
    expect(Math.max(...depths)).toBeCloseTo(around, 5);
  });

  it.each(castlings)('va au plus court, sans saut ni angle : roque %s', (_, kingX, fromX, toX, side) => {
    const { way, points } = wayOf(kingX, fromX, toX, side);
    const straight = [fromX, toX].map((x) => Math.sqrt((x - kingX) ** 2 - around ** 2));
    const turn = [fromX, toX].map((x) => Math.asin(around / Math.abs(x - kingX)));
    const length = [...straight, ...turn.map((angle) => angle * around)].reduce((sum, part) => sum + part);
    const strides = points.slice(1).map((point, index) => point.clone().sub(points[index] ?? point));

    expect(way.getLength()).toBeCloseTo(length, 6);
    for (const [index, stride] of strides.entries()) {
      expect(stride.length()).toBeCloseTo(length / 500, 5);
      expect(stride.angleTo(strides[index - 1] ?? stride)).toBeLessThan(0.02);
    }
  });
});

describe('une pièce qui ne va pas tout droit', () => {
  const [from, to] = [new Vector3(0, 0.02, 0), new Vector3(0.3, 0.02, 0)];
  const way = new Path().moveTo(0, 0).lineTo(0, 0.2).lineTo(0.3, 0.2).lineTo(0.3, 0);
  const detour: Carry = { from, to, way, lift: 0.05, scaleFrom: 1 };

  it('suit son chemin en s’élevant comme une autre, et part et arrive exactement aux deux bouts', () => {
    expect(carryPose(detour, 0).position).toEqual(from);
    expect(carryPose(detour, 1).position).toEqual(to);
    const { x, y, z } = carryPose(detour, 0.5).position;
    expect([x, z]).toEqual([expect.closeTo(0.15, 9), expect.closeTo(0.2, 9)]);
    expect(y).toBeCloseTo(0.07, 9);
  });

  it('met le temps qu’il faut pour tout son chemin', () => {
    expect(carrySeconds(detour)).toBeCloseTo(0.35 + 1.4 * (0.7 + 0.1), 9);
  });

  it('ne survole que ce qui est sur son chemin', () => {
    const post = (z: number) => (at: Vector3) => (Math.hypot(at.x - 0.15, at.z - z) < 0.0006 ? 0.12 : 0.02);

    expect(planCarry(from, to, post(0), 0, HAND, way).lift).toBeCloseTo(0.008, 9);
    expect(planCarry(from, to, post(0.2), 0, HAND, way)).toMatchObject({ way, lift: expect.closeTo(0.108, 9) as number });
    expect(planCarry(from, to, post(0)).lift).toBeCloseTo(0.108, 9);
  });
});

describe('une pièce qu’une autre pousse', () => {
  const pushed: Carry = { ...carry, lift: 0.06, pushed: [0, 0.1, 0.5, 1] };

  it('va d’une image à la suivante comme on le lui dit, sans quitter l’échiquier', () => {
    const steps = carrySteps(pushed);
    expect(steps).toBe(3 * EVERY);
    const shareAt = (step: number) => {
      const { position, scale } = carryPose(pushed, step / steps);
      expect(position.y).toBeCloseTo(0.02, 12);
      expect(scale).toBe(1);
      return position.distanceTo(carry.from) / carry.from.distanceTo(carry.to);
    };
    [0, 0.1, 0.5, 1].forEach((share, image) => {
      expect(shareAt(image * EVERY)).toBeCloseTo(share, 9);
    });
    // Entre deux images, tout droit de l'une à l'autre.
    expect(shareAt(1.5 * EVERY)).toBeCloseTo(0.3, 9);
  });

  it('attend sur sa case avant de partir, et reste au bout ensuite', () => {
    expect(carryPose(pushed, -0.4).position).toEqual(carry.from);
    expect(carryPose(pushed, 1).position).toEqual(carry.to);
    // Au bout de ce qu'on lui a dit, même si ce n'est pas tout son chemin.
    const halted = carryPose({ ...pushed, pushed: [0, 0.2, 0.5] }, 1.6).position;
    expect(halted.distanceTo(carry.from)).toBeCloseTo(0.5 * carry.from.distanceTo(carry.to), 9);
  });
});

describe('planCarry', () => {
  const from = new Vector3(0, 0.02, 0);
  const to = new Vector3(0.3, 0.02, 0);
  /** Un mur de cette hauteur, entre ces deux endroits du trajet, posé sur l'échiquier. */
  const wall = (start: number, end: number, height: number) => (at: Vector3) =>
    at.x > start && at.x < end ? 0.02 + height : 0.02;

  it('reste au ras de l’échiquier quand rien ne barre le chemin, en un seul arc', () => {
    const plan = planCarry(from, to, () => 0.02);

    expect(plan).toMatchObject({ from, to, rise: 0.5, fall: 0.5, scaleFrom: 1 });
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

  it.each([
    ['départ', from, 0.01, 0.5],
    ['arrivée', to, 0.5, 0.01],
  ])('fait au plus raide quand la place même est prise : %s', (_, end, rise, fall) => {
    const plan = planCarry(from, to, (at) => (at.equals(end) ? 0.1 : 0.02));

    expect(plan).toMatchObject({ rise, fall });
    expect(plan.lift).toBeCloseTo(0.088, 9);
  });

  it('passe au-dessus de ce qui barre le chemin d’aussi haut que le veut la main, et la garde', () => {
    const hand = { clearance: 20, handling: 0.5, travel: 2 };
    const plan = planCarry(from, to, wall(0.12, 0.18, 0.05), 0, hand);

    expect(plan.lift).toBeCloseTo(0.07, 9);
    expect(plan.hand).toEqual(hand);
    expect(planCarry(from, to, () => 0.02).hand).toEqual(HAND);
  });

  it('passe plus haut si on le demande, jamais plus bas qu’il ne faut', () => {
    const topAt = wall(0.12, 0.18, 0.05);

    expect(planCarry(from, to, topAt, 0.09).lift).toBe(0.09);
    expect(planCarry(from, to, topAt, 0.03).lift).toBeCloseTo(0.058, 9);
  });
});

describe('evened', () => {
  const from = new Vector3(0, 0.02, 0);
  const to = new Vector3(0.3, 0.02, 0);
  /** Une voisine tout contre le départ, et une autre contre l'arrivée. */
  const topAt = ({ x }: Vector3) => ((x > 0.008 && x < 0.04) || (x > 0.27 && x < 0.295) ? 0.12 : 0.02);
  const plan = planCarry(from, to, topAt);
  /** De combien la pièce avance à chaque pas. */
  const strides = (one: Carry) => carryPath(one).slice(1).map((at, index) => at.distanceTo(carryPath(one)[index] ?? at));
  /** Combien de fois elle va plus vite en pointe qu'en moyenne. */
  const rush = (one: Carry) => {
    const by = strides(one);
    return (Math.max(...by) * by.length) / by.reduce((sum, stride) => sum + stride, 0);
  };

  it('suit le même chemin, dans le même temps, des deux bouts exactement', () => {
    const even = evened(plan, topAt);
    expect(carrySteps(even)).toBe(carrySteps(plan));
    expect(carryPose(even, 0).position).toEqual(from);
    expect(carryPose(even, 1).position).toEqual(to);
    const path = Array.from({ length: 4001 }, (_, index) => carryPose({ ...even, lengths: undefined }, index / 4000).position);
    for (const at of carryPath(even)) expect(Math.min(...path.map((one) => one.distanceTo(at)))).toBeLessThan(0.0005);
  });

  it('ne bondit plus au départ d’une montée raide : une seule pointe, au milieu, à peine plus vive que la moyenne', () => {
    expect(plan.rise).toBeLessThan(0.3);
    expect(rush(plan)).toBeGreaterThan(2);
    const even = evened(plan, topAt);
    expect(rush(even)).toBeLessThan(1.6);
    const by = strides(even);
    const peak = by.indexOf(Math.max(...by)) / by.length;
    expect(Math.abs(peak - 0.5)).toBeLessThan(0.15);
    // Elle prend de la vitesse, puis la perd, sans à-coup.
    const tenths = Array.from({ length: 10 }, (_, tenth) => by[Math.round(((tenth + 0.5) / 10) * by.length)] ?? 0);
    expect(tenths.slice(0, 5)).toEqual([...tenths.slice(0, 5)].sort((a, b) => a - b));
    expect(tenths.slice(5)).toEqual([...tenths.slice(5)].sort((a, b) => b - a));
  });

  it('ne touche rien à ses vrais pas, quitte à monter ou descendre un peu plus raide', () => {
    const steeper = { rise: 0, fall: 0 };
    for (let near = 0.004; near < 0.016; near += 0.0005) {
      for (const flip of [false, true]) {
        const beside = ({ x }: Vector3) => ((flip ? 0.3 - x : x) > near && (flip ? 0.3 - x : x) < 0.05 ? 0.08 : 0.02);
        const before = planCarry(from, to, beside);
        const even = evened(before, beside);
        expect(margin(even, beside)).toBeGreaterThanOrEqual(0);
        const [close, far] = flip ? (['fall', 'rise'] as const) : (['rise', 'fall'] as const);
        expect(even[close]).toBeLessThanOrEqual(before[close]);
        // L'autre bout n'y est pour rien.
        expect(even[far]).toBe(before[far]);
        steeper[close] += Number(even[close] !== before[close]);
      }
    }
    expect(steeper.rise).toBeGreaterThan(0);
    expect(steeper.fall).toBeGreaterThan(0);
  });

  it.each([
    ['au départ', () => 3, { rise: 0.49, fall: 0.5 }],
    ['au milieu, tout juste', (last: number) => last / 2, { rise: 0.5, fall: 0.49 }],
    ['à l’arrivée', (last: number) => last - 3, { rise: 0.5, fall: 0.49 }],
  ])('ne se presse que d’un cran, du côté où elle a touché : %s', (_, where, ends) => {
    const arc: Carry = { from, to, lift: 0.008, scaleFrom: 1 };
    const places = carrySteps(arc) + 1;
    // Un nombre pair de places : la moitié en est une.
    expect(places % 2).toBe(0);
    // La première fois qu'on la regarde, ce pas touche ; ensuite, plus rien.
    let asked = -1;
    const once = () => ((asked += 1) === where(places) ? 1 : 0);
    expect(evened(arc, once)).toMatchObject({
      rise: expect.closeTo(ends.rise, 9) as number,
      fall: expect.closeTo(ends.fall, 9) as number,
    });
  });

  it('attend sur place tant qu’elle n’a pas bougé, puis part', () => {
    const late: Carry = { from, to, lift: 0, scaleFrom: 1, lengths: [0, 0, 0.3] };
    expect(carryPose(late, 0).position).toEqual(from);
    expect(carryPose(late, 1).position).toEqual(to);
    // Une pièce qui ne va nulle part reste où elle est.
    const still = evened({ from, to: from, lift: 0, scaleFrom: 1 }, () => 0);
    for (const part of [0, 0.5, 1]) expect(carryPose(still, part).position.distanceTo(from)).toBeLessThan(1e-12);
  });

  it('s’arrête au plus raide si la place même est prise', () => {
    const even = evened(plan, () => 0.1);
    expect(Math.min(even.rise ?? 0.5, even.fall ?? 0.5)).toBeCloseTo(0.01, 9);
  });
});

describe('planExit', () => {
  // La pièce prise sort vers les x positifs ; l'autre arrive d'où on veut.
  const square = new Vector3(0, 0.02, 0);
  const aside = new Vector3(0.3, 0, 0);
  const topAt = (at: Vector3) => (at.x < 0.25 ? 0.02 : 0);
  const pawn: Extent = { height: 0.045, radius: 0.015 };
  const king: Extent = { height: 0.0955, radius: 0.0196 };
  const bishop: Extent = { height: 0.06, radius: 0.0196 };
  const exitFrom = (from: Vector3, taker = pawn, to = square, hand = HAND) => {
    const taking = planCarry(from, to, () => 0.02, 0, hand);
    const exit = planExit(square, aside, topAt, pawn, { ...taker, carry: taking });
    return { taking, exit };
  };
  /** Le moindre écart entre les deux pièces, de côté ou en hauteur, si l'une part à ce pas. */
  const gap = (taking: Carry, { carry: leaving, delay }: Exit, taker = pawn) => {
    const arriving = carryPath(taking);
    const path = carryPath(leaving);
    const gaps = Array.from({ length: delay + path.length }, (_, step) => {
      const at = arriving[step] ?? taking.to;
      const takenAt = path[Math.max(0, step - delay)] ?? leaving.to;
      const beside = Math.hypot(at.x - takenAt.x, at.z - takenAt.z) - taker.radius - pawn.radius;
      const above = Math.max(takenAt.y - at.y - taker.height, at.y - takenAt.y - pawn.height);
      return Math.max(beside, above);
    });
    return Math.min(...gaps);
  };

  /** Le pas où une pièce est à un centimètre de son départ : on voit qu'elle a bougé. */
  const moved = (carry: Carry) => carryPath(carry).findIndex((at) => at.distanceTo(carry.from) >= 0.01);

  it.each([
    ['de derrière', new Vector3(-0.3, 0.02, 0)],
    ['de côté', new Vector3(0, 0.02, 0.3)],
  ])('s’écarte au plus bas, le plus tard possible, devant une pièce qui vient %s', (_, from) => {
    const { taking, exit } = exitFrom(from);

    expect(exit.carry).toEqual(planCarry(square, aside, topAt));
    expect(gap(taking, exit)).toBeGreaterThanOrEqual(0.003 - 1e-9);
    expect(gap(taking, { ...exit, delay: exit.delay + 2 })).toBeLessThan(0.003);
    expect(exit.delay).toBeGreaterThan(0.2 * carrySteps(taking));
  });

  it('part aux trois quarts du geste de l’autre, au plus tard, même si rien ne presse', () => {
    const { taking, exit } = exitFrom(new Vector3(0, 0.02, -0.3), pawn, new Vector3(0, 0.02, -0.055));

    expect(exit.carry).toEqual(planCarry(square, aside, topAt));
    expect(exit.delay).toBe(Math.floor(0.75 * (carrySteps(taking) + 1)));
  });

  it('s’enlève juste par-dessus une pièce qui vient droit sur elle, sans se presser plus qu’il ne faut', () => {
    const { taking, exit } = exitFrom(new Vector3(0.1, 0.02, 0));
    const { carry: leaving, delay } = exit;

    expect(gap(taking, exit)).toBeGreaterThanOrEqual(0.003 - 1e-9);
    expect(leaving.lift).toBeGreaterThanOrEqual(0.045);
    expect(leaving.lift).toBeLessThan(0.075);
    expect(leaving.rise).toBeGreaterThanOrEqual(0.2);
    expect(leaving.rise).toBeLessThan(0.5);
    expect(leaving.fall).toBe(planCarry(square, aside, topAt, leaving.lift).fall);
    expect(delay).toBeGreaterThan(0);
    // L'autre a visiblement bougé la première ; plus doucement, ce ne serait plus le cas.
    expect(delay + moved(leaving)).toBeGreaterThanOrEqual(moved(taking));
    const softer = { ...leaving, rise: (leaving.rise ?? NaN) + 0.01 };
    for (let later = 1; later < carrySteps(taking); later += 1) {
      if (later + moved(softer) < moved(taking)) continue;
      expect(gap(taking, { carry: softer, delay: later })).toBeLessThan(0.003);
    }
  });

  it('se presse davantage quand une pièce haute vient de tout près', () => {
    const { taking, exit } = exitFrom(new Vector3(0.055, 0.02, 0), king);

    expect(gap(taking, exit, king)).toBeGreaterThanOrEqual(0.003 - 1e-9);
    expect(exit.carry.rise).toBeLessThan(0.2);
    expect(exit.carry.rise).toBeGreaterThan(0.05);
  });

  it.each([
    ['à côté', -0.3],
    ['par-dessus', 0.1],
    ['en vain', 0.02],
  ])('donne à la pièce prise la main de celle qui prend : %s', (_, x) => {
    const hand = { clearance: 5, handling: 0.6, travel: 0.5 };
    const { taking, exit } = exitFrom(new Vector3(x, 0.02, 0), pawn, square, hand);

    expect(exit.carry.hand).toEqual(hand);
    expect(exit.carry.lift).toBeGreaterThanOrEqual(0.005);
    if (x !== 0.02) expect(gap(taking, exit)).toBeGreaterThanOrEqual(0.003 - 1e-9);
  });

  it.each([
    ['droit sur elle, du plus loin', [0.2, 0, 0], pawn, 0, true],
    ['droit sur elle, un grand roi depuis la case voisine', [0.055, 0, 0], king, 0, false],
    ['droit sur elle, un pion depuis la case voisine', [0.055, 0, 0], pawn, 0, false],
    ['de côté, un grand roi de plus près encore', [0, 0.04, 0], king, 0, false],
    ['droit sur elle, un grand roi porté haut', [0.055, 0, 0.06], king, 0, false],
    ['de biais, un fou porté haut, quand une rangée barre la sortie', [0.04, 0.035, 0.12], bishop, 0.09, true],
    ['droit sur elle, quand une rangée toute proche barre la sortie', [0.2, 0, 0], pawn, 0.03, true],
    ['par-dessus elle, comme un cavalier', [0.055, 0.11, 0.06], pawn, 0, true],
  ] as const)('sort au mieux, sans toucher ni l’autre ni ses voisines : %s', (_, [x, z, lift], taker, row, second) => {
    const beyond = row === 0.03 ? 0.04 : 0.1;
    const over = (at: Vector3) => Math.max(topAt(at), Math.abs(at.x - beyond) < 0.02 ? 0.02 + row : 0);
    const taking = planCarry(new Vector3(x, 0.02, z), square, () => 0.02, lift);
    const { carry: leaving, delay } = planExit(square, aside, over, pawn, { ...taker, carry: taking });
    const { rise = NaN } = leaving;
    const last = Math.floor(0.75 * (carrySteps(taking) + 1));
    /** Le dernier pas où cette sortie passe ; 0 si elle ne passe jamais. */
    const latest = (carry: Carry) =>
      (margin(carry, over) >= 0 &&
        Array.from({ length: last }, (_, before) => last - before).find(
          (later) => gap(taking, { carry, delay: later }, taker) >= 0.003,
        )) ||
      0;
    /** Vrai si, à ce pas, la pièce qui prend bouge visiblement la première. */
    const isSecond = (carry: Carry, later: number) => later + moved(carry) >= moved(taking);
    const highest = Math.max(...carryPath(taking).map(({ y }) => y));
    const lowest = planCarry(square, aside, over);

    // Elle ne touche rien, part après l'autre, et pas un pas plus tôt qu'il ne faut.
    expect(gap(taking, { carry: leaving, delay }, taker)).toBeGreaterThanOrEqual(0.003);
    expect(margin(leaving, over)).toBeGreaterThanOrEqual(0);
    expect(delay).toBe(latest(leaving));
    expect(delay).toBeGreaterThan(0);
    expect(isSecond(leaving, delay)).toBe(second);
    for (let percent = 20; percent <= 50; percent += 1) {
      const other = { ...leaving, rise: percent / 100 };
      const later = latest(other);
      const lower = { ...other, lift: Math.max(lowest.lift, leaving.lift - 0.01) };
      // Plus bas, rien ne passerait.
      if (leaving.lift > lowest.lift) expect(latest(lower), `plus bas, ${String(percent)} %`).toBe(0);
      // Plus vive qu'un cinquième du geste, seulement si rien d'autre ne passe.
      if (rise < 0.2) expect(later, `${String(percent)} %`).toBe(0);
      // Plus douce, elle bougerait la première ; sinon, elle part le plus tard possible.
      else if (other.rise > rise && second) expect(later > 0 && isSecond(other, later), `${String(percent)} %`).toBe(false);
      else if (!second) expect(later, `${String(percent)} %`).toBeLessThanOrEqual(delay);
    }
    if (rise < 0.2) {
      expect(leaving.lift).toBeCloseTo(highest + taker.height + 0.003, 9);
      expect(latest({ ...leaving, rise: rise + 0.01 })).toBe(0);
    }
  });

  it('se contente de 3 mm, tout juste, entre une pièce et l’autre', () => {
    // Deux pièces sans épaisseur : la première glisse 3 mm sous la seconde, exactement.
    const flat: Extent = { height: 0, radius: 0.015 };
    const carry: Carry = { from: new Vector3(-0.3, 0, 0), to: new Vector3(), lift: 0, scaleFrom: 1 };
    const exit = planExit(new Vector3(0, 0.003, 0), new Vector3(0.3, 0.003, 0), () => 0, flat, { ...flat, carry });

    expect(exit.delay).toBe(Math.floor(0.75 * (carrySteps(carry) + 1)));
  });

  it('part aussitôt et au plus raide si rien ne passe', () => {
    const { exit } = exitFrom(new Vector3(0.02, 0.02, 0));

    expect(exit.delay).toBe(1);
    expect(exit.carry.rise).toBe(0.01);
    expect(exit.carry.lift).toBeGreaterThan(0.045);
  });
});
