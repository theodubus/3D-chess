import { describe, expect, it } from 'vitest';
import { airOf, shade } from './air';
import salon from './salon.json';
import { Fades } from './sides';

const bare = { ...salon, fire: undefined, pane: undefined, nook: undefined };

describe('airOf', () => {
  it('donne aux matières ce que dit la description', () => {
    const air = airOf(salon);
    expect(air.flame.value).toBe(1.1);
    expect(air.ember.value.toArray()).toEqual([1, 0.41, 0.135]);
    expect(air.lamps.value).toBe(0.97);
    expect(air.room.value.toArray()).toEqual([2.5, 2.5, 2.7, 2]);
    // Le fond tel que l'écran le montre, et non la lumière qu'il vaut.
    expect(air.night.value.toArray().map((value) => Math.round(value * 255))).toEqual([10, 11, 10]);
    expect(air.nook.value.x).toBeCloseTo(1.84);
    expect(air.nook.value.y).toBeCloseTo(-1.82);
    expect(air.hearth.value.toArray()).toEqual([-2.19, 6.5]);
    expect(air.paneX.value).toBe(-0.06);
    expect(air.pane.value.b).toBeGreaterThan(air.pane.value.r);
  });

  it('se passe de feu, de fenêtre et de meuble d’angle', () => {
    const air = airOf(bare);
    expect(air.flame.value).toBe(0);
    expect(air.hearth.value.y).toBe(0);
    expect(air.pane.value.toArray()).toEqual([0, 0, 0]);
    expect(Math.hypot(...air.nook.value.toArray())).toBeGreaterThan(10);
  });
});

describe('shade', () => {
  it('dit au sol quels murs sont effacés', () => {
    const [air, fades] = [airOf(salon), new Fades()];
    Object.assign(fades.of, { west: { value: 0.1 }, east: { value: 0.2 }, north: { value: 0.3 }, south: { value: 0.4 }, nook: { value: 0.5 } });
    shade(air, fades);
    expect(air.shown.value.toArray()).toEqual([0.1, 0.2, 0.3, 0.4]);
    expect(air.cornered.value).toBe(0.5);
  });
});
