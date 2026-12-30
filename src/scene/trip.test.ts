import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../game/steps';
import type { HandPosture } from './arm';
import { REST } from './seat';
import { finish } from './search';
import { type Touched, type Trip, checkTrip, handOf, isClear, planTrip, seekTrip, stepsOf } from './trip';

/** Une main ouverte de tant, qui pince ce point. */
const at = (x: number, y: number, z: number, open = 0): HandPosture => ({ ...REST.right, grip: new Vector3(x, y, z), open });
const [FROM, TO] = [at(0, 0.8, 0.3, 0.2), at(0.3, 0.8, -0.1)];
const free: Touched = () => 0;
/** Un mur mince entre les deux, jusqu'à cette hauteur. */
const wall = (top: number): Touched => ({ grip: { x, y } }) => (x > 0.1 && x < 0.13 && y < top ? 0.01 : 0);

/** Où passe la main, pas à pas, sans compter l'attente. */
function pathOf(trip: Trip): HandPosture[] {
  return Array.from({ length: trip.steps + 1 }, (_, step) => handOf({ ...trip, step }));
}
const highest = (trip: Trip) => Math.max(...pathOf(trip).map(({ grip }) => grip.y)) - 0.8;

describe('stepsOf', () => {
  it('compte un départ, puis tant par mètre, détour compris', () => {
    const seconds = (detour: number) => stepsOf(FROM, TO, detour) * STEP_SECONDS;
    expect(seconds(0)).toBeCloseTo(0.28 + 0.8 * 0.5, 2);
    expect(seconds(0.1) - seconds(0)).toBeCloseTo(0.08, 2);
  });

  it('compte aussi le temps de pencher le dos, et de le redresser', () => {
    const seconds = (from: number, to: number) => stepsOf({ ...FROM, lean: from }, TO, 0, to) * STEP_SECONDS;
    expect(seconds(10, 40) - seconds(10, 10)).toBeCloseTo(0.15, 2);
    expect(seconds(40, 10)).toBe(seconds(10, 40));
    expect(stepsOf(FROM, { ...TO, lean: 30 }, 0)).toBe(stepsOf(FROM, TO, 0, 30));
  });
});

describe('un trajet vers le menton', () => {
  const chin: HandPosture = { ...at(0.1, 1, 0.3), chin: 1 };
  /** De combien la main s'élève au-dessus de la ligne droite, à cette part d'un trajet qui monte d'un mètre. */
  const above = (from: HandPosture, to: HandPosture, share: number) => {
    const trip: Trip = { from, to, high: 1, aside: 0, step: 0, steps: 1000 };
    return handOf(trip, 1000 * share).grip.y - handOf({ ...trip, high: 0 }, 1000 * share).grip.y;
  };

  it('prend trois dixièmes de seconde de plus, à l’aller comme au retour', () => {
    const seconds = (from: HandPosture, to: HandPosture) => stepsOf(from, to, 0) * STEP_SECONDS;
    const flat = { ...chin, chin: 0 };
    expect(seconds(FROM, chin) - seconds(FROM, flat)).toBeCloseTo(0.3, 2);
    expect(seconds(chin, FROM) - seconds(flat, FROM)).toBeCloseTo(0.3, 2);
    expect(stepsOf(chin, chin, 0)).toBe(stepsOf(flat, flat, 0));
  });

  it('quitte la table avant d’avancer, et arrive sous le menton sans passer plus haut ; le retour est le même à l’envers', () => {
    for (const share of [0.1, 0.35, 0.6, 0.8]) expect(above(FROM, chin, share)).toBeCloseTo(above(chin, FROM, 1 - share), 9);
    expect(above(FROM, chin, 0.35)).toBeCloseTo(1, 9);
    expect(above(FROM, chin, 0.76)).toBeCloseTo(0, 9);
    expect(above(FROM, TO, 0.5)).toBeCloseTo(1, 9);
    expect(above(FROM, TO, 0.76)).toBeGreaterThan(0.4);
  });
});

describe('handOf', () => {
  const trip: Trip = { from: FROM, to: TO, high: 0.1, aside: 0.05, step: 0, steps: 200 };

  it('va d’une posture à l’autre, et finit exactement sur elle', () => {
    expect(handOf(trip).grip).toEqual(FROM.grip);
    expect(handOf({ ...trip, step: 200 })).toBe(TO);
    expect(handOf(trip, 200)).toBe(TO);
    expect(handOf(trip, Infinity)).toBe(TO);
    expect(handOf({ ...trip, step: 60 }, 40)).toEqual(handOf({ ...trip, step: 100 }));
    expect(handOf(trip, 100).grip.x).toBeCloseTo(0.15, 9);
  });

  it('attend son départ sans bouger', () => {
    expect(handOf({ ...trip, step: -50 }).grip).toEqual(FROM.grip);
    expect(handOf({ ...trip, step: -50 }, 50).grip).toEqual(FROM.grip);
    expect(handOf({ ...trip, step: -50 }, 150)).toEqual(handOf(trip, 100));
  });

  it('passe au-dessus de la ligne droite, et plus près de soi, d’autant qu’on le dit', () => {
    const { grip } = handOf(trip, 100);
    expect(grip.y).toBeCloseTo(0.9, 9);
    expect(grip.z).toBeCloseTo(0.1 + 0.05, 9);
    expect(highest(trip)).toBeCloseTo(0.1, 9);
  });

  it('s’écarte aussi vers sa droite, et ouvre moins les doigts, si on le dit', () => {
    const { grip, open } = handOf({ ...trip, across: -0.02, open: 0.5 }, 100);
    expect(grip.x).toBeCloseTo(0.15 - 0.02, 9);
    expect(open).toBe(0.5);
    expect(handOf({ ...trip, across: -0.02, open: 0.5 }).grip).toEqual(FROM.grip);
  });

  it('penche le dos pendant tout le trajet, du départ à l’arrivée', () => {
    const leaning = { ...trip, from: { ...FROM, lean: 12 }, lean: 40 };
    const leans = [0, 50, 100, 150, 199].map((step) => handOf(leaning, step).lean);
    expect(leans[0]).toBe(12);
    expect(leans[2]).toBeCloseTo(26, 9);
    expect(leans).toEqual([...leans].sort((one, other) => one - other));
    expect(leans[4]).toBeCloseTo(40, 2);
    // Arrivée, la main reprend exactement sa posture, qui ne demande plus rien au dos.
    expect(handOf(leaning, 200)).toBe(TO);
    expect(handOf({ ...trip, from: { ...FROM, lean: 12 } }, 100).lean).toBeCloseTo(6, 9);
  });

  it('ouvre les doigts en partant, et les ferme en arrivant', () => {
    expect(handOf(trip).open).toBe(0.2);
    expect(handOf(trip, 30).open).toBe(1);
    expect(handOf(trip, 150).open).toBe(1);
    expect(handOf(trip, 199).open).toBeLessThan(0.01);
    // Elle avance en douceur : à peine partie, à peine arrivée.
    expect(handOf(trip, 20).grip.distanceTo(FROM.grip)).toBeLessThan(0.02);
  });
});

describe('seekTrip et checkTrip', () => {
  it('trouvent la même chose qu’une recherche d’une traite, en rendant la main avant chaque regard', () => {
    let looked = 0;
    const touched: Touched = (...asked) => {
      looked += 1;
      return wall(0.9)(...asked);
    };
    const search = seekTrip(FROM, TO, touched, { waits: true });
    let most = 0;
    let found = search.next();
    for (; !found.done; found = search.next()) {
      most = Math.max(most, looked);
      looked = 0;
    }
    // Le premier regarde aussi les deux bouts.
    expect(most).toBeLessThanOrEqual(3);
    expect(found.value).toEqual(planTrip(FROM, TO, wall(0.9), { waits: true }));
    for (const trip of [found.value, { ...found.value, high: 0 }]) {
      expect(finish(checkTrip(trip, wall(0.9)))).toBe(isClear(trip, wall(0.9)));
    }
  });

  it('refusent vite un trajet gêné au milieu : ils regardent de loin en loin d’abord', () => {
    let looked = 0;
    const touched: Touched = (...asked) => {
      looked += 1;
      return wall(0.9)(...asked);
    };
    const straight = { ...planTrip(FROM, TO, free), high: 0 };
    expect(isClear(straight, free)).toBe(true);
    expect(isClear(straight, touched)).toBe(false);
    expect(looked).toBeLessThan(12);
  });
});

describe('planTrip', () => {
  it('va presque droit quand rien ne gêne, sans attendre', () => {
    const trip = planTrip(FROM, TO, free, { waits: true });
    expect(trip).toMatchObject({ from: FROM, to: TO, high: 0.01, aside: 0, step: 0 });
    expect(trip.steps).toBe(stepsOf(FROM, TO, 0.01));
  });

  it('passe juste au-dessus de ce qui gêne, même mince : elle regarde à chaque centimètre', () => {
    const trip = planTrip(FROM, TO, wall(0.86));
    expect(isClear(trip, wall(0.86))).toBe(true);
    expect(trip.aside).toBe(0);
    expect(highest(trip)).toBeGreaterThan(0.06);
    expect(highest(trip)).toBeLessThan(0.09);
    expect(pathOf(trip).every((hand) => wall(0.86)(hand, 0, 0) === 0)).toBe(true);
    expect(isClear({ ...trip, high: 0.01 }, wall(0.86))).toBe(false);
  });

  it('contourne plutôt qu’elle ne monte, si c’est plus court', () => {
    // Une colonne sans fin sur la ligne droite, trois centimètres autour d'elle.
    const column: Touched = ({ grip }) => (Math.hypot(grip.x - 0.15, grip.z - 0.1) < 0.02 ? 0.01 : 0);
    const trip = planTrip(FROM, TO, column);
    expect(isClear(trip, column)).toBe(true);
    expect(trip.high).toBe(0.01);
    expect(Math.abs(trip.aside)).toBeLessThan(0.07);
  });

  it('monte plutôt qu’elle ne contourne, si on lui demande d’aller droit', () => {
    // Une colonne haute de cinq centimètres.
    const post: Touched = ({ grip }) => (Math.hypot(grip.x - 0.15, grip.z - 0.1) < 0.025 && grip.y < 0.85 ? 0.01 : 0);
    const [round, over] = [planTrip(FROM, TO, post), planTrip(FROM, TO, post, { straight: true })];
    expect(round.high).toBe(0.01);
    expect(Math.hypot(round.across ?? 0, round.aside)).toBeGreaterThan(0.02);
    expect(over).toMatchObject({ across: 0, aside: 0, open: 1 });
    expect(over.high).toBeCloseTo(0.055, 9);
    expect([round, over].every((trip) => isClear(trip, post))).toBe(true);
    // Un écart d'un centimètre et demi de chaque côté ne vaut pas de rester six centimètres plus bas.
    const slim: Touched = ({ grip }) => (Math.hypot(grip.x - 0.15, grip.z - 0.1) < 0.018 && grip.y < 0.87 ? 0.01 : 0);
    expect(planTrip(FROM, TO, slim, { straight: true })).toMatchObject({ across: 0, aside: 0 });
    // Trop haute, elle se contourne quand même.
    const column: Touched = ({ grip }) => (Math.hypot(grip.x - 0.15, grip.z - 0.1) < 0.02 ? 0.01 : 0);
    expect(planTrip(FROM, TO, column, { straight: true }).high).toBe(0.01);
  });

  it('s’écarte d’un centimètre et demi, d’un côté ou de l’autre, si cela suffit', () => {
    // Un mur sans fin d'un côté de la ligne droite, qu'elle frôle.
    for (const side of [1, -1]) {
      const beside: Touched = ({ grip: { x, z } }) => {
        const off = 0.8 * (x - 0.15) + 0.6 * (z - 0.1);
        return x > 0.12 && x < 0.18 && side * off < 0.005 ? 0.01 : 0;
      };
      const trip = planTrip(FROM, TO, beside);
      expect(isClear(trip, beside)).toBe(true);
      expect(Math.hypot(trip.across ?? 0, trip.aside)).toBeCloseTo(0.015, 9);
      expect(side * ((trip.across ?? 0) + trip.aside)).toBeGreaterThan(0);
    }
  });

  it('garde les doigts moins ouverts quand il n’y a pas la place de les ouvrir', () => {
    const narrow: Touched = ({ open, grip }) => (open > 0.6 && grip.y < 0.9 ? 0.01 : 0);
    expect(planTrip(FROM, TO, narrow)).toMatchObject({ high: 0.01, aside: 0, across: 0, open: 0.5 });
    const narrower: Touched = ({ open, grip }) => (open > 0.3 && grip.y < 0.9 ? 0.01 : 0);
    expect(planTrip(FROM, TO, narrower)).toMatchObject({ high: 0.01, open: 0.2 });
    expect(planTrip(FROM, TO, free).open).toBe(1);
  });

  it('laisse la main frôler ses voisines tout près des deux bouts, et pas plus loin', () => {
    const grazing = (depth: number, reach: number): Touched => ({ grip }) => {
      const away = Math.min(grip.distanceTo(FROM.grip), grip.distanceTo(TO.grip));
      return away > 0 && away < reach ? depth : 0;
    };
    const straight = { ...planTrip(FROM, TO, free), high: 0.01 };
    expect(isClear(straight, grazing(0.0029, 0.0015))).toBe(true);
    expect(isClear(straight, grazing(0.0031, 0.0015))).toBe(false);
    expect(isClear(straight, grazing(0.0029, 0.05))).toBe(false);
  });

  it('passe d’ordinaire plus en avant si on le demande, et cherche de là', () => {
    const trip = planTrip(FROM, TO, free, { ahead: 0.12 });
    expect(trip).toMatchObject({ high: 0.01, aside: -0.12 });
    expect(trip.steps).toBe(stepsOf(FROM, TO, 0.13));
    // Une gêne à dix centimètres devant la ligne droite : elle passe plus près de soi, sans revenir sur la ligne.
    const front: Touched = ({ grip: { x, z } }) => (z < 0.3 - (4 / 3) * x - 0.1 ? 0.01 : 0);
    const { aside } = planTrip(FROM, TO, front, { ahead: 0.12 });
    expect(aside).toBeGreaterThan(-0.12);
    expect(aside).toBeLessThan(0);
  });

  it('passe aussi d’ordinaire plus haut si on le demande, et cherche de là', () => {
    const trip = planTrip(FROM, TO, free, { ahead: 0.1, above: 0.14 });
    expect(trip).toMatchObject({ aside: -0.1 });
    expect(trip.high).toBeCloseTo(0.15, 9);
    expect(trip.steps).toBe(stepsOf(FROM, TO, 0.25));
  });

  it('attend que la place se libère, si on le lui permet, et pas plus qu’il ne faut', () => {
    // Un bras barre la route pendant les 0,3 premières secondes.
    const crossing: Touched = ({ grip }, after) => (grip.x > 0.02 && after * STEP_SECONDS < 0.3 ? 0.01 : 0);
    const trip = planTrip(FROM, TO, crossing, { waits: true });
    expect(isClear(trip, crossing)).toBe(true);
    expect(-trip.step * STEP_SECONDS).toBeGreaterThan(0);
    expect(-trip.step * STEP_SECONDS).toBeLessThan(0.3);
    expect(planTrip(FROM, TO, crossing).step).toBe(0);
  });

  it('penche le dos d’autant qu’on le demande, et y met le temps', () => {
    const [still, leant] = [planTrip(FROM, TO, free), planTrip(FROM, TO, free, { lean: 30 })];
    expect(still.lean).toBe(TO.lean);
    expect(leant.lean).toBe(30);
    expect((leant.steps - still.steps) * STEP_SECONDS).toBeCloseTo(0.15, 2);
  });

  it('ne part jamais avant le pas demandé', () => {
    expect(planTrip(FROM, TO, free, { least: 60 }).step).toBe(-60);
    expect(planTrip(FROM, TO, wall(1.3), { least: 60, waits: true }).step).toBe(-60);
  });

  it('ne se laisse pas arrêter par ce que la main touche déjà au départ ou à l’arrivée', () => {
    // Serrée entre deux pièces aux deux bouts ; entre les deux, rien.
    const tight: Touched = ({ grip }) => (grip.distanceTo(FROM.grip) < 0.012 || grip.distanceTo(TO.grip) < 0.012 ? 0.002 : 0);
    const trip = planTrip(FROM, TO, tight);
    expect(trip.high).toBe(0.01);
    expect(isClear(trip, tight)).toBe(true);
  });

  it('prend le moins mauvais quand rien ne passe, sans attendre', () => {
    const fog: Touched = ({ grip }) => (grip.x > 0.05 && grip.x < 0.25 ? Math.max(0.001, 1 - grip.y) : 0);
    const trip = planTrip(FROM, TO, fog, { waits: true });
    expect(isClear(trip, fog)).toBe(false);
    expect(trip.high).toBeCloseTo(0.205, 9);
    expect(trip.step).toBe(0);
  });
});
