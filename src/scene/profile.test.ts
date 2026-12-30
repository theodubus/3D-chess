import { BoxGeometry, CylinderGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { createPieceGeometry } from './piece-shapes';
import { depthAround, depthIn, profileOf } from './profile';

/** Un cône droit posé à y = 0 : 2 centimètres de rayon en bas, 1 en haut, 6 de haut. */
const cone = profileOf(new CylinderGeometry(0.01, 0.02, 0.06, 64).translate(0, 0.03, 0));

describe('profileOf', () => {
  it('lit la hauteur et le rayon de chaque tranche, entre les sommets aussi', () => {
    expect(cone.height).toBeCloseTo(0.06, 6);
    expect(cone.radii.length).toBeGreaterThanOrEqual(24);
    const middle = cone.radii[12] ?? [];
    expect(Math.min(...middle)).toBeGreaterThan(0.0145);
    expect(Math.max(...middle)).toBeLessThan(0.0155);
  });

  it('suit une forme qui n’est pas ronde', () => {
    const plank = profileOf(new BoxGeometry(0.08, 0.02, 0.02).translate(0, 0.01, 0));

    expect(depthIn(plank, 0.035, 0.01, 0)).toBeGreaterThan(0);
    expect(depthIn(plank, 0, 0.01, 0.035)).toBe(0);
    expect(depthIn(plank, 0, 0.01, 0.005)).toBeGreaterThan(0);
  });

  it('garde le vrai contour des pièces : un roi, étroit au cou, large au pied', () => {
    const king = profileOf(createPieceGeometry('k'));

    expect(depthIn(king, 0.015, 0.002, 0)).toBeGreaterThan(0.001);
    expect(depthIn(king, 0.015, 0.04, 0)).toBe(0);
  });
});

describe('depthIn', () => {
  it('mesure jusqu’au bord le plus proche, de côté ou par le dessus', () => {
    expect(depthIn(cone, 0.012, 0.03, 0)).toBeCloseTo(0.003, 3);
    expect(depthIn(cone, 0, 0.058, 0)).toBeCloseTo(0.002, 6);
  });

  it('rend 0 dehors : à côté, au-dessus, en dessous', () => {
    expect(depthIn(cone, 0.03, 0.03, 0)).toBe(0);
    expect(depthIn(cone, 0, 0.0601, 0)).toBe(0);
    expect(depthIn(cone, 0, -0.001, 0)).toBe(0);
  });

  it('grossit la forme de la marge, de côté et par le dessus, jamais par le dessous', () => {
    expect(depthIn(cone, 0.018, 0.03, 0, 0.005)).toBeCloseTo(0.002, 3);
    expect(depthIn(cone, 0, 0.063, 0, 0.005)).toBeCloseTo(0.002, 6);
    expect(depthIn(cone, 0, -0.001, 0, 0.005)).toBe(0);
  });
});

describe('depthAround', () => {
  it('mesure de côté seulement, jusqu’en haut de la forme, qu’une autre continue', () => {
    expect(depthAround(cone, 0.012, 0.03, 0)).toBeCloseTo(0.003, 3);
    expect(depthAround(cone, 0, 0.058, 0)).toBeGreaterThan(0.009);
    expect(depthAround(cone, 0.03, 0.03, 0)).toBe(0);
    expect(depthAround(cone, 0, 0.0601, 0)).toBe(0);
    expect(depthAround(cone, 0, -0.001, 0)).toBe(0);
  });

  it('se contente d’un contour plus grossier, si on le lui donne', () => {
    const coarse = profileOf(new CylinderGeometry(0.01, 0.02, 0.06, 64).translate(0, 0.03, 0), { slice: 0.02, sectors: 8 });
    expect(coarse.radii).toHaveLength(3);
    expect(coarse.radii[0]).toHaveLength(8);
    // Une tranche garde son plus grand rayon : le contour grossier est un peu plus large.
    const depth = depthAround(coarse, 0.012, 0.03, 0);
    expect(depth).toBeGreaterThan(depthAround(cone, 0.012, 0.03, 0));
    expect(depth).toBeLessThan(0.0051);
  });
});
