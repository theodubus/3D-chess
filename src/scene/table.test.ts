import { Box3, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { TABLE, createTable } from './table';

// Les sommets sont en simple précision : au micromètre près.
const PRECISION = 6;

describe('createTable', () => {
  it('occupe exactement ses dimensions, posée sur le sol et centrée', () => {
    const box = new Box3().setFromObject(createTable());

    expect(box.min.x).toBeCloseTo(-TABLE.width / 2, PRECISION);
    expect(box.max.x).toBeCloseTo(TABLE.width / 2, PRECISION);
    expect(box.min.z).toBeCloseTo(-TABLE.depth / 2, PRECISION);
    expect(box.max.z).toBeCloseTo(TABLE.depth / 2, PRECISION);
    expect(box.min.y).toBeCloseTo(0, PRECISION);
    expect(box.max.y).toBeCloseTo(TABLE.height, PRECISION);
  });

  it('a un pied sous chaque coin, du sol au plateau, en retrait du bord', () => {
    const table = createTable();
    const legs = table.children.filter((child) => child.name === 'table-leg');
    const corners = legs.map((leg) => {
      const box = new Box3().setFromObject(leg);
      expect(box.min.y).toBeCloseTo(0, PRECISION);
      expect(box.max.y).toBeCloseTo(TABLE.height - TABLE.topThickness, PRECISION);
      const outerX = Math.max(Math.abs(box.min.x), Math.abs(box.max.x));
      const outerZ = Math.max(Math.abs(box.min.z), Math.abs(box.max.z));
      expect(TABLE.width / 2 - outerX).toBeCloseTo(TABLE.legInset, PRECISION);
      expect(TABLE.depth / 2 - outerZ).toBeCloseTo(TABLE.legInset, PRECISION);
      return `${String(Math.sign(leg.position.x))},${String(Math.sign(leg.position.z))}`;
    });

    expect(corners.sort()).toEqual(['-1,-1', '-1,1', '1,-1', '1,1']);
  });

  it('porte et reçoit des ombres sur chacune de ses pièces', () => {
    const meshes = createTable().children.filter((child) => child instanceof Mesh);

    expect(meshes).toHaveLength(5);
    for (const mesh of meshes) {
      expect(mesh.castShadow).toBe(true);
      expect(mesh.receiveShadow).toBe(true);
    }
  });

  it('a un plateau plein, qui dépasse les pieds', () => {
    const top = createTable().getObjectByName('table-top');
    if (!top) throw new Error('plateau absent');
    const box = new Box3().setFromObject(top);

    expect(box.max.y - box.min.y).toBeCloseTo(TABLE.topThickness, PRECISION);
    expect(box.max.x - box.min.x).toBeCloseTo(TABLE.width, PRECISION);
  });
});
