import { Box3, Color, DirectionalLight, HemisphereLight, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createScene } from './scene';

function namedObject(name: string) {
  const object = createScene().getObjectByName(name);
  if (!object) throw new Error(`objet absent de la scène : ${name}`);
  return object;
}

describe('createScene', () => {
  it('contient le sol, la table et deux lumières, rien d’autre', () => {
    const names = createScene().children.map((child) => child.name);

    expect(names.sort()).toEqual(['ambient-light', 'floor', 'key-light', 'table']);
  });

  it('a un fond de couleur', () => {
    expect(createScene().background).toBeInstanceOf(Color);
  });

  it('a un sol horizontal à y = 0, tourné vers le haut, plus large que la table', () => {
    const floor = namedObject('floor');
    floor.updateMatrixWorld();
    const floorBox = new Box3().setFromObject(floor);
    const tableBox = new Box3().setFromObject(namedObject('table'));
    const normal = new Vector3(0, 0, 1).transformDirection(floor.matrixWorld);

    expect(floor).toBeInstanceOf(Mesh);
    expect(floorBox.min.y).toBeCloseTo(0, 9);
    expect(floorBox.max.y).toBeCloseTo(0, 9);
    expect(normal.y).toBeCloseTo(1, 9);
    expect(floorBox.min.x).toBeLessThan(tableBox.min.x);
    expect(floorBox.max.z).toBeGreaterThan(tableBox.max.z);
  });

  it('montre l’ombre de la table : la lumière en porte, le sol la reçoit', () => {
    const key = namedObject('key-light');

    expect(key).toBeInstanceOf(DirectionalLight);
    expect(key.castShadow).toBe(true);
    expect(namedObject('floor').receiveShadow).toBe(true);
  });

  it('calcule les ombres sur toute la table', () => {
    const scene = createScene();
    const key = scene.getObjectByName('key-light');
    const table = scene.getObjectByName('table');
    if (!(key instanceof DirectionalLight) || !table) throw new Error('scène incomplète');
    scene.updateMatrixWorld();
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.updateMatrices(key);

    const { min, max } = new Box3().setFromObject(table);
    for (const x of [min.x, max.x]) {
      for (const y of [min.y, max.y]) {
        for (const z of [min.z, max.z]) {
          const seen = new Vector3(x, y, z).project(key.shadow.camera);
          expect(Math.abs(seen.x)).toBeLessThan(1);
          expect(Math.abs(seen.y)).toBeLessThan(1);
          expect(Math.abs(seen.z)).toBeLessThan(1);
        }
      }
    }
  });

  it('éclaire aussi ce que la lumière principale laisse dans l’ombre', () => {
    const ambient = namedObject('ambient-light');

    if (!(ambient instanceof HemisphereLight)) throw new Error('lumière d’ambiance absente');
    expect(ambient.intensity).toBeGreaterThan(0);
  });
});
