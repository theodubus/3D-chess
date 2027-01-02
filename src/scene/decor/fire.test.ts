import { BufferGeometry, Mesh, ShaderMaterial, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { airOf } from './air';
import { Fire, flicker } from './fire';
import salon from './salon.json';

const { fire: plan } = salon;

describe('flicker', () => {
  it('vacille autour de 1, sans jamais s’éteindre ni se répéter vite', () => {
    const values = Array.from({ length: 2000 }, (_, at) => flicker(at / 20, plan));
    expect(Math.min(...values)).toBeGreaterThan(0.84);
    expect(Math.max(...values)).toBeLessThan(1.16);
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.25);
    expect(values.reduce((sum, value) => sum + value, 0) / values.length).toBeCloseTo(1, 1);
    expect(flicker(7, { waver: 0, pace: 1 })).toBe(1);
    expect(flicker(4, { waver: 0.7, pace: 1 })).toBe(flicker(2, { waver: 0.7, pace: 2 }));
  });
});

describe('Fire', () => {
  it('dresse ses flammes entre les bûches, et bat du même éclat qu’elles', () => {
    const [air, wood, fade] = [airOf(salon), new Mesh(new BufferGeometry()), { value: 1 }];
    const fire = new Fire(wood, new Texture(), plan, air, fade);
    expect(wood.children).toEqual(fire.tongues);
    expect(fire.tongues).toHaveLength(4);
    const [first] = fire.tongues;
    // Son pied est où le dit la description.
    expect((first?.position.y ?? NaN) - (first?.geometry.parameters.height ?? NaN) / 2).toBeCloseTo(0.405);
    expect(first?.position.z).toBe(0.152);

    air.time.value = 3;
    const beat = flicker(3, plan);
    expect(fire.burn()).toBeCloseTo(1.1 * beat);
    expect(air.flame.value).toBeCloseTo(1.1 * beat);
    expect(first?.material.uniforms.power?.value).toBeCloseTo(1.05 * beat);
    expect(first?.material.uniforms.time).toBe(air.time);
    const { material } = wood;
    expect(material instanceof ShaderMaterial && material.uniforms.power?.value).toBeCloseTo(Math.sqrt(1.1) * beat);
  });
});
