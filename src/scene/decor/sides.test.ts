import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { DecorPlan } from './plan';
import salon from './salon.json';
import { Fades, seenFrom, sideOf } from './sides';

/** Les côtés effacés vus d'ici. */
const gone = (x: number, y: number, z: number, plan: DecorPlan = salon) =>
  Object.entries(seenFrom(new Vector3(x, y, z), plan)).filter(([, seen]) => !seen).map(([side]) => side);

describe('sideOf', () => {
  it('reconnaît un côté par son nom, et refuse le reste', () => {
    expect(sideOf('west')).toBe('west');
    expect(() => sideOf('ouest')).toThrow('côté inconnu : ouest');
    expect(() => sideOf(undefined)).toThrow('côté inconnu : undefined');
  });
});

describe('seenFrom', () => {
  it('efface le mur derrière lequel passe la caméra, dès ce qu’il porte, et lui seul', () => {
    expect(gone(0, 1.5, 1.8)).toEqual([]);
    // La pièce fait 2,48 mètres de chaque côté, et chaque mur porte ses meubles.
    expect(gone(0, 1.5, 1.89)).toEqual(['south']);
    expect(gone(0, 1.5, -2.12)).toEqual([]);
    expect(gone(0, 1.5, -2.14)).toEqual(['north']);
    expect(gone(-1.85, 1.5, 0)).toEqual([]);
    expect(gone(-1.87, 1.5, 0)).toEqual(['west']);
    expect(gone(1.85, 1.5, 0)).toEqual([]);
    expect(gone(1.87, 1.5, 0)).toEqual(['east']);
  });

  it('efface le meuble d’angle vu de derrière lui, pas à côté', () => {
    expect(gone(2, 1.5, -2)).toContain('nook');
    expect(gone(2, 1.5, 0)).not.toContain('nook');
    expect(gone(1.2, 1.5, -1.2)).not.toContain('nook');
    expect(gone(2, 1.5, -2, { ...salon, nook: undefined })).not.toContain('nook');
  });

  it('efface la lampe vue de haut ou de trop près : elle cacherait l’échiquier', () => {
    expect(gone(1, 1.9, 0)).toEqual([]);
    expect(gone(1, 2, 0)).toEqual(['lamp']);
    expect(gone(0.59, 0.9, 0)).toEqual(['lamp']);
  });
});

describe('Fades', () => {
  it('efface et ramène chaque côté en un peu moins d’un tiers de seconde, sans dépasser', () => {
    const fades = new Fades();
    const seen = seenFrom(new Vector3(0, 1.5, 2.2), salon);
    fades.follow(seen, 0.1);
    expect(fades.of.south.value).toBeCloseTo(0.65);
    expect(fades.of.north.value).toBe(1);
    fades.follow(seen, 1);
    expect(fades.of.south.value).toBe(0);
    fades.follow(seenFrom(new Vector3(0, 1.5, 1), salon), 0.2);
    expect(fades.of.south.value).toBeCloseTo(0.7);
  });
});
