import { MathUtils } from 'three';
import { describe, expect, it } from 'vitest';
import { handsAt } from './long-clock';

describe('handsAt', () => {
  it('est à l’heure de qui la regarde, l’aiguille des heures entre deux chiffres', () => {
    const { hours, minutes } = handsAt(new Date(2027, 0, 2, 15, 30, 30), 0);
    expect(MathUtils.radToDeg(minutes)).toBeCloseTo(183);
    expect(MathUtils.radToDeg(hours)).toBeCloseTo(105.25);
    expect(MathUtils.radToDeg(handsAt(new Date(2027, 0, 2, 12, 0, 0), 0).hours)).toBe(0);
  });

  it('bat la seconde : une pour aller, une pour revenir', () => {
    const swing = (time: number) => handsAt(new Date(), time).pendulum;
    expect(swing(0.5)).toBeCloseTo(0.049);
    expect(swing(1)).toBeCloseTo(0);
    expect(swing(1.5)).toBeCloseTo(-0.049);
    expect(swing(2.5)).toBeCloseTo(0.049);
  });
});
