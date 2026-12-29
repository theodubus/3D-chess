import { Chess, SQUARES } from 'chess.js';
import { Box3, Color, DirectionalLight, HemisphereLight, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD, squareCenter } from './board';
import { PieceMesh, createPieces } from './pieces';
import { createScene, setLight } from './scene';
import { TABLE } from './table';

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

  it('a, case par case, les pièces de départ de chess.js, centrées et posées sur l’échiquier', () => {
    const scene = createScene();
    scene.updateMatrixWorld();
    const pieces: PieceMesh[] = [];
    scene.traverse((object) => {
      if (object instanceof PieceMesh) pieces.push(object);
    });
    const chess = new Chess();

    expect(pieces).toHaveLength(32);
    for (const square of SQUARES) {
      const { x, z } = squareCenter(square);
      const here = pieces.filter((mesh) => {
        const at = mesh.getWorldPosition(new Vector3());
        return Math.abs(at.x - x) < 1e-9 && Math.abs(at.z - z) < 1e-9;
      });
      const expected = chess.get(square);

      expect(here.map(({ piece }) => piece), square).toEqual(expected ? [expected] : []);
      for (const mesh of here) {
        const bottom = new Box3().setFromObject(mesh).min.y;
        expect(bottom).toBeCloseTo(TABLE.height + BOARD.thickness, 6);
      }
    }
  });

  it('pose l’échiquier au milieu de la table, sans déborder', () => {
    const board = new Box3().setFromObject(namedObject('board-frame'));

    expect(board.max.x).toBeLessThan(TABLE.width / 2);
    expect(board.max.z).toBeLessThan(TABLE.depth / 2);
    expect(board.min.x).toBeCloseTo(-board.max.x, 6);
  });

  it('pose sur la table, à côté de l’échiquier, les pièces qui en sont sorties', () => {
    const scene = createScene(createPieces(new Map(), { w: [{ color: 'w', type: 'q' }], b: [] }));
    scene.updateMatrixWorld();
    const queen = scene.getObjectByName('aside')?.getObjectByName('white-queen');
    if (!queen) throw new Error('dame absente');
    const { min } = new Box3().setFromObject(queen);

    expect(min.y).toBeCloseTo(TABLE.height, 6);
    expect(scene.getObjectByName('pieces')?.children).toEqual([]);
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

describe('setLight', () => {
  const lights = (scene: ReturnType<typeof createScene>) => {
    const key = scene.getObjectByName('key-light');
    const ambient = scene.getObjectByName('ambient-light');
    if (!(key instanceof DirectionalLight)) throw new Error('lumière principale absente');
    if (!(ambient instanceof HemisphereLight)) throw new Error('lumière d’ambiance absente');
    return { key, ambient };
  };

  it('donne à chaque lumière sa force, à la construction puis à la demande', () => {
    const scene = createScene(undefined, { azimuth: 0, elevation: 45, key: 1.5, ambient: 0.4 });
    expect(lights(scene).key.intensity).toBe(1.5);
    expect(lights(scene).ambient.intensity).toBe(0.4);

    setLight(scene, { azimuth: 0, elevation: 45, key: 3, ambient: 2 });
    expect(lights(scene).key.intensity).toBe(3);
    expect(lights(scene).ambient.intensity).toBe(2);
  });

  it('place la lumière principale : 0 du côté des blancs, 90 à leur droite, 90 de haut à la verticale', () => {
    const scene = createScene();
    const from = (azimuth: number, elevation: number) => {
      setLight(scene, { azimuth, elevation, key: 1, ambient: 1 });
      return lights(scene).key.position.clone().normalize();
    };
    const half = Math.SQRT1_2;

    expect(from(0, 45).distanceTo(new Vector3(0, half, half))).toBeCloseTo(0, 9);
    expect(from(90, 45).distanceTo(new Vector3(half, half, 0))).toBeCloseTo(0, 9);
    expect(from(30, 90).distanceTo(new Vector3(0, 1, 0))).toBeCloseTo(0, 9);
  });
});
