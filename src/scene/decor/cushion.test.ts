import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Cushion, roomFor } from './cushion';

const give = { ease: [0, 0.2, 1], span: [-20, 10] };

describe('roomFor', () => {
  it('lit entre deux mesures, et s’arrête aux deux bouts', () => {
    for (const [lean, room] of [[-90, 0], [-20, 0], [-12.5, 0.1], [-5, 0.2], [2.5, 0.6], [10, 1], [50, 1]] as const) expect(roomFor(lean, give), String(lean)).toBeCloseTo(room, 9);
    expect(roomFor(Infinity, give)).toBe(1);
  });
});

describe('Cushion', () => {
  it('reprend sa forme en un dixième de seconde environ, la dépasse un peu, puis se pose', () => {
    const mesh = new Mesh();
    const cushion = new Cushion(mesh, give);
    const full = () => mesh.morphTargetInfluences?.[0] ?? NaN;
    cushion.press(-20, 1);
    expect(full()).toBe(0);
    const path = Array.from({ length: 60 }, () => {
      cushion.press(50, 1 / 60);
      return full();
    });
    expect(path.findIndex((value) => value > 0.9)).toBeGreaterThan(4);
    expect(path.findIndex((value) => value > 0.9)).toBeLessThan(9);
    expect(Math.max(...path)).toBeGreaterThan(1.02);
    expect(Math.max(...path)).toBeLessThanOrEqual(1.05);
    expect(path.at(-1)).toBeCloseTo(1, 2);
  });

  it('ne traverse jamais le dos qui le quitte, ni celui qui revient d’un coup', () => {
    const mesh = new Mesh();
    const cushion = new Cushion(mesh, give);
    for (let lean = -20; lean < 10; lean += 0.5) {
      cushion.press(lean, 1 / 60);
      expect(mesh.morphTargetInfluences?.[0]).toBeLessThanOrEqual(roomFor(lean, give));
    }
    cushion.press(50, 1);
    cushion.press(-5, 1 / 60);
    expect(mesh.morphTargetInfluences?.[0]).toBeLessThanOrEqual(0.2);
  });

  it('fait la même chose, que les images se suivent vite ou lentement', () => {
    const [one, other] = [new Mesh(), new Mesh()];
    const [slow, fast] = [new Cushion(one, give), new Cushion(other, give)];
    slow.press(50, 0.1);
    for (let step = 0; step < 6; step += 1) fast.press(50, 0.1 / 6);
    expect(one.morphTargetInfluences?.[0]).toBeCloseTo(other.morphTargetInfluences?.[0] ?? NaN, 6);
  });
});
