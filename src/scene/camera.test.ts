import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createCamera, frameTable } from './camera';
import { createTable } from './table';

/** Les coins de la table dans l'image : visibles entre -1 et 1 sur chaque axe. */
function tableCornersInView(aspect: number): Vector3[] {
  const camera = createCamera();
  frameTable(camera, aspect);
  const { min, max } = new Box3().setFromObject(createTable());
  return [min.x, max.x].flatMap((x) =>
    [min.y, max.y].flatMap((y) =>
      [min.z, max.z].map((z) => new Vector3(x, y, z).project(camera)),
    ),
  );
}

describe('frameTable', () => {
  it.each([
    ['un téléphone tenu droit', 9 / 19.5],
    ['un carré', 1],
    ['un écran large', 16 / 9],
    ['un écran très large', 32 / 9],
  ])('montre toute la table, sans la perdre au loin : %s', (_, aspect) => {
    const corners = tableCornersInView(aspect);
    const farthest = Math.max(...corners.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]));

    expect(farthest).toBeLessThan(1);
    expect(farthest).toBeGreaterThan(0.6);
    for (const { z } of corners) expect(Math.abs(z)).toBeLessThan(1);
  });

  it('regarde la table d’au-dessus, sans pencher l’image', () => {
    const camera = createCamera();
    frameTable(camera, 1);
    const up = new Vector3(0, 1, 0).transformDirection(camera.matrixWorldInverse);

    expect(camera.position.y).toBeGreaterThan(1);
    expect(up.x).toBeCloseTo(0, 9);
    expect(up.y).toBeGreaterThan(0);
  });
});
