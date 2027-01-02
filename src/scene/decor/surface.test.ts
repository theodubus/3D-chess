import { MeshBasicMaterial, Texture, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { airOf } from './air';
import salon from './salon.json';
import { bakedSurface, dissolving } from './surface';

describe('bakedSurface', () => {
  it('partage l’air du décor, et ne lit une image ou le sol que s’il le faut', () => {
    const [air, fade, map] = [airOf(salon), { value: 1 }, new Texture()];
    const wall = bakedSurface(null, air, fade, false);
    expect(wall.defines).toEqual({});
    expect(wall.uniforms.flame).toBe(air.flame);
    expect(wall.uniforms.fade).toBe(fade);
    const floor = bakedSurface(map, air, fade, true);
    expect(floor.defines).toEqual({ MAP: '', FLOOR: '' });
    expect(floor.uniforms.map?.value).toBe(map);
  });
});

describe('dissolving', () => {
  it('crible la matière selon ce que se voit son côté, une fois sa couleur lue', () => {
    const fade = { value: 0.5 };
    const material = dissolving(new MeshBasicMaterial(), fade);
    const shader = { uniforms: {}, fragmentShader: 'void main() {\n#include <color_fragment>\n}' } as WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, undefined as unknown as WebGLRenderer);
    expect(shader.uniforms.fade).toBe(fade);
    expect(shader.fragmentShader).toMatch(/^uniform float fade;/);
    expect(shader.fragmentShader).toContain('#include <color_fragment>\ndissolve(fade);');
    // three.js garde un programme par clé : sans elle, il servirait celui d'une matière qui ne s'efface pas.
    expect(material.customProgramCacheKey()).toBe('dissolving');
  });
});
