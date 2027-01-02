import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { partOf, partsOf } from './kinds';

describe('partsOf et partOf', () => {
  it('trouvent les mailles d’un objet, dont les matières se lisent du fichier', () => {
    const [plain, lit] = [new Mesh(undefined, new MeshBasicMaterial()), new Mesh(undefined, new MeshStandardMaterial())];
    const object = new Group().add(plain, new Group().add(lit), new Mesh(undefined, new ShaderMaterial()));
    object.name = 'fauteuil';
    expect(partsOf(object)).toEqual([plain, lit]);
    expect(partOf(lit)).toBe(lit);
    expect(() => partOf(object)).toThrow('une maille attendue : fauteuil');
  });
});
