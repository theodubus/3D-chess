import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createChair } from './chair';
import { TABLE } from './table';

describe('createChair', () => {
  const chair = createChair();
  const box = new Box3().setFromObject(chair);

  it('est posée sur le sol, sans toucher la table', () => {
    expect(chair.name).toBe('chair');
    expect(box.min.y).toBeCloseTo(0, 6);
    expect(box.min.z).toBeGreaterThan(TABLE.depth / 2 + 0.05);
  });

  it('a une assise à hauteur d’homme, un dossier plus haut que la table, et tient droite', () => {
    const seat = new Box3().setFromObject(chair.children[0] ?? chair);
    expect(seat.max.y).toBeCloseTo(0.4425, 6);
    expect(box.max.y).toBeGreaterThan(TABLE.height);
    expect(box.min.x).toBeCloseTo(-box.max.x, 6);
  });

  it('porte et reçoit des ombres', () => {
    for (const part of chair.children) {
      expect(part.castShadow).toBe(true);
      expect(part.receiveShadow).toBe(true);
    }
  });
});
