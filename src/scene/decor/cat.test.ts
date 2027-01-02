import { InstancedBufferGeometry, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { airOf } from './air';
import { Cat, breathOf } from './cat';
import salon from './salon.json';

describe('breathOf', () => {
  it('inspire, souffle plus lentement, puis s’arrête un instant', () => {
    expect(breathOf(0)).toBe(0);
    expect(breathOf(0.2 * 3.4)).toBeCloseTo(0.5);
    expect(breathOf(0.4 * 3.4)).toBeCloseTo(1);
    expect(breathOf(0.64 * 3.4)).toBeCloseTo(0.5);
    expect(breathOf(0.9 * 3.4)).toBe(0);
    expect(breathOf(1.4 * 3.4)).toBeCloseTo(1);
  });
});

describe('Cat', () => {
  it('gonfle son flanc avec son souffle, et n’a tout son poil que de près', () => {
    const skin = new Mesh(new SphereGeometry(0.1));
    const whiskers = new Mesh();
    whiskers.userData.light = [0.1, 0.2, 0.3, 0.4];
    skin.add(whiskers);
    skin.position.set(1.7, 0.5, -1.7);
    const cat = new Cat(skin, { map: null, marks: null, wide: 0.75, lamp: new Vector3() }, airOf(salon), { value: 1 });
    const { geometry, material } = skin;
    if (!(geometry instanceof InstancedBufferGeometry) || !(material instanceof ShaderMaterial)) throw new Error('un chat sans poil');
    expect(geometry.boundingSphere?.radius).toBeCloseTo(0.12);
    expect(material.defines).toEqual({ STRAND: '0.00115', LOCK: '0.00850', LONGEST: '0.01500', WIDE: '0.75000' });
    expect(whiskers.material instanceof ShaderMaterial && (whiskers.material.uniforms.muzzle?.value as Vector3).toArray()).toEqual([0.1, 0.2, 0.3, 0.4]);

    cat.sleep(0.4 * 3.4, new Vector3(1, 1, -1));
    expect(material.uniforms.swell?.value).toBeCloseTo(0.0045);
    expect([geometry.instanceCount, material.uniforms.layers?.value, whiskers.visible]).toEqual([26, 26, true]);
    cat.sleep(0, new Vector3(-1, 1, 1));
    expect(material.uniforms.swell?.value).toBe(0);
    expect([geometry.instanceCount, material.uniforms.layers?.value, whiskers.visible]).toEqual([10, 10, false]);
  });
});
