import type { PieceSymbol } from 'chess.js';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD } from './board';
import { createPieceGeometry } from './piece-shapes';

const TYPES: PieceSymbol[] = ['p', 'r', 'n', 'b', 'q', 'k'];

function boxOf(type: PieceSymbol) {
  const geometry = createPieceGeometry(type);
  geometry.computeBoundingBox();
  const { boundingBox } = geometry;
  if (!boundingBox) throw new Error('forme vide');
  return boundingBox;
}

/** L'épaisseur de la pièce, d'un flanc à l'autre, au point donné ; tout en millimètres. */
function thicknessAt(type: PieceSymbol, forward: number, height: number): number {
  const piece = new Mesh(createPieceGeometry(type), new MeshBasicMaterial({ side: DoubleSide }));
  const from = new Vector3(forward / 1000, height / 1000, 1);
  const hits = new Raycaster(from, new Vector3(0, 0, -1)).intersectObject(piece);
  return 1000 * ((hits.at(-1)?.distance ?? 0) - (hits[0]?.distance ?? 0));
}

function isSolidAt(type: PieceSymbol, forward: number, height: number): boolean {
  return thicknessAt(type, forward, height) > 0;
}

describe('createPieceGeometry', () => {
  it.each(TYPES)('pose la pièce à y = 0, centrée, sans déborder de sa case : %s', (type) => {
    const { min, max } = boxOf(type);

    expect(min.y).toBeCloseTo(0, 6);
    for (const edge of [-min.x, max.x, -min.z, max.z]) {
      expect(edge).toBeGreaterThan(0.2 * BOARD.squareSide);
      expect(edge).toBeLessThan(0.45 * BOARD.squareSide);
    }
    expect(min.z + max.z).toBeCloseTo(0, 6);
  });

  it('range les tailles comme un jeu de tournoi : pion, tour, cavalier, fou, dame, roi', () => {
    const heights = TYPES.map((type) => boxOf(type).max.y);

    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(new Set(heights).size).toBe(TYPES.length);
    expect(boxOf('p').max.y).toBeCloseTo(0.045, 6);
    expect(boxOf('k').max.y).toBeCloseTo(0.0955, 6);
  });

  it.each(TYPES)('n’a que des sommets et des normales que la carte graphique sait lire : %s', (type) => {
    const geometry = createPieceGeometry(type);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');

    expect(position.count).toBeGreaterThan(1000);
    expect(normal.count).toBe(position.count);
    expect([...position.array, ...normal.array].every(Number.isFinite)).toBe(true);
  });

  it('dessine un cavalier de profil : naseaux en avant, creux sous la ganache, encolure pleine', () => {
    expect(isSolidAt('n', 18, 30)).toBe(true);
    expect(isSolidAt('n', 9, 23)).toBe(false);
    expect(isSolidAt('n', -9, 30)).toBe(true);
    expect(isSolidAt('n', -18, 30)).toBe(false);
    expect(thicknessAt('n', 17, 30)).toBeLessThan(0.8 * thicknessAt('n', -8, 20));
  });

  it('couronne la tour de six créneaux, à la même hauteur', () => {
    const tower = new Mesh(createPieceGeometry('r'));
    const tops = Array.from({ length: 120 }, (_, index) => {
      const angle = (2 * Math.PI * (index + 0.5)) / 120;
      const above = new Vector3(0.011 * Math.cos(angle), 1, 0.011 * Math.sin(angle));
      const [hit] = new Raycaster(above, new Vector3(0, -1, 0)).intersectObject(tower);
      return hit ? (1000 * hit.point.y).toFixed(1) : 'vide';
    });
    const rises = tops.filter((top, index) => top === '51.5' && tops.at(index - 1) === '46.0');

    expect(new Set(tops)).toEqual(new Set(['46.0', '51.5']));
    expect(rises).toHaveLength(6);
  });

  it('donne des perles à la dame, et des bras à la croix du roi', () => {
    expect(isSolidAt('q', 12.8, 75)).toBe(true);
    expect(isSolidAt('q', -12.8, 75)).toBe(true);
    expect(isSolidAt('k', 4.5, 90)).toBe(true);
    expect(isSolidAt('k', 4.5, 94)).toBe(false);
    expect(isSolidAt('k', 0, 94)).toBe(true);
  });
});
