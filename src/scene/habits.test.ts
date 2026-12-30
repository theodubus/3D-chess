import { describe, expect, it } from 'vitest';
import { BOARD } from './board';
import { Habits, MIDDLE, type Place } from './habits';
import { TABLE } from './table';

/** Vit ce temps par dixièmes de seconde, et rend chaque place nouvelle avec l'heure où elle commence. */
function live(habits: Habits, seconds: number, thinking: boolean): [at: number, place: Place][] {
  const changes: [number, Place][] = [];
  let last = habits.place;
  for (let tenth = 1; tenth <= seconds * 10; tenth += 1) {
    habits.pass(0.1, thinking);
    if (habits.place !== last) changes.push([tenth / 10, habits.place]);
    last = habits.place;
  }
  return changes;
}

const share = (changes: [number, Place][], place: Place) =>
  changes.filter(([, other]) => other === place).length / changes.length;

describe('Habits', () => {
  it('commence la main au bord de la table, le regard au milieu de l’échiquier', () => {
    const habits = new Habits(1);
    expect(habits.place).toBe('edge');
    expect(habits.gaze).toBe(MIDDLE);
    expect(MIDDLE.toArray()).toEqual([0, TABLE.height + BOARD.thickness, 0]);
  });

  it('change de place toutes les cinq à dix secondes en attendant, rarement pour le menton', () => {
    const changes = live(new Habits(1), 2000, false);
    const stays = changes.slice(1).map(([at], index) => at - (changes[index]?.[0] ?? 0));

    expect(Math.min(...stays)).toBeGreaterThan(4.9);
    expect(Math.max(...stays)).toBeLessThan(10.1);
    expect(share(changes, 'chin')).toBeGreaterThan(0.05);
    expect(share(changes, 'chin')).toBeLessThan(0.25);
    expect(share(changes, 'side')).toBeGreaterThan(0.3);
  });

  it('va surtout au menton pour réfléchir, une ou deux secondes après le coup d’en face', () => {
    const firsts = Array.from({ length: 200 }, (_, seed) => live(new Habits(seed), 3, true)[0]);
    for (const first of firsts) {
      expect(first?.[0]).toBeGreaterThan(0.85);
      expect(first?.[0]).toBeLessThan(2.25);
    }
    const chins = firsts.filter((first) => first?.[1] === 'chin').length;
    expect(chins / firsts.length).toBeGreaterThan(0.55);
    expect(chins / firsts.length).toBeLessThan(0.85);
    // Du menton, elle revient toujours au bord de la table.
    const changes = live(new Habits(3), 500, true);
    changes.forEach(([, place], index) => {
      if (place === 'chin' && changes[index + 1]) expect(changes[index + 1]?.[1]).toBe('edge');
    });
  });

  it('garde son envie de changer de place tant que la main n’est pas libre, et la suit dès qu’elle l’est', () => {
    const habits = new Habits(1);
    for (let tenth = 0; tenth < 300; tenth += 1) habits.pass(0.1, false, false);
    expect(habits.place).toBe('edge');
    habits.pass(0, false);
    expect(habits.place).not.toBe('edge');
    // Une envie suivie, la suivante prend son temps.
    const { place } = habits;
    habits.pass(4.9, false);
    expect(habits.place).toBe(place);
  });

  it('quitte le menton pour jouer, et rien d’autre', () => {
    const habits = new Habits(1);
    for (const place of ['chin', 'edge', 'side'] as const) {
      habits.place = place;
      habits.play();
      expect(habits.place).toBe(place === 'side' ? 'side' : 'edge');
    }
    // Il réfléchira de nouveau au coup suivant : la main repart bientôt.
    live(habits, 3, true);
    habits.play();
    const [first] = live(habits, 3, true);
    expect(first?.[0]).toBeLessThan(2.25);
  });

  it('fait errer le regard sur l’échiquier, et le lève parfois vers l’autre joueur', () => {
    const habits = new Habits(2);
    const gazes = new Set([habits.gaze]);
    for (let tenth = 0; tenth < 6000; tenth += 1) {
      habits.pass(0.1, false);
      gazes.add(habits.gaze);
    }
    const up = [...gazes].filter(({ y }) => y > 1);
    const down = [...gazes].filter(({ y }) => y < 1);

    // Un regard dure entre huit dixièmes de seconde et deux secondes et demie.
    expect(gazes.size).toBeGreaterThan(600 / 2.5);
    expect(gazes.size).toBeLessThan(600 / 0.8);
    expect(up).toHaveLength(1);
    expect(up[0]?.z).toBeLessThan(-0.3);
    for (const { x, y, z } of down) {
      expect(y).toBe(MIDDLE.y);
      expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(3 * BOARD.squareSide);
    }
    expect(Math.max(...down.map(({ x }) => x))).toBeGreaterThan(2.5 * BOARD.squareSide);
    expect(Math.min(...down.map(({ z }) => z))).toBeLessThan(-2.5 * BOARD.squareSide);
  });

  it('refait la même suite avec la même graine, et une autre avec une autre', () => {
    const first = live(new Habits(5), 200, false);
    expect(live(new Habits(5), 200, false)).toEqual(first);
    expect(live(new Habits(6), 200, false)).not.toEqual(first);
  });
});
