import { Box3, type BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import { dice } from './dice.ts';
import { buildLogs } from './logs.ts';

describe('dice', () => {
  it('tire toujours les mêmes nombres, entre ses bornes', () => {
    const [one, other] = [dice(7), dice(7)];
    const drawn = Array.from({ length: 200 }, () => one(2, 5));
    expect(drawn).toEqual(Array.from({ length: 200 }, () => other(2, 5)));
    expect(Math.min(...drawn)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...drawn)).toBeLessThan(5);
    expect(new Set(drawn).size).toBe(200);
  });
});

describe('buildLogs', () => {
  it('tient dans le foyer, posé sur l’âtre, et dit la matière de chaque point', () => {
    const logs = buildLogs();
    const { min, max } = new Box3().setFromBufferAttribute(logs.getAttribute('position') as BufferAttribute);
    // Le foyer fait quatre-vingts centimètres de large, et trente de profondeur au plus.
    expect(Math.max(-min.x, max.x)).toBeLessThan(0.37);
    expect(min.y).toBeGreaterThan(0.32);
    expect(max.y).toBeLessThan(0.6);
    expect(min.z).toBeGreaterThan(0.05);
    expect(max.z).toBeLessThan(0.32);
    expect(new Set(logs.getAttribute('_kind').array)).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(logs.index?.count).toBeGreaterThan(10_000);
  });
});
