import { type Material, ShaderMaterial, type Texture } from 'three';
import type { Air } from './air';
import baked from './shaders/baked.glsl?raw';
import dissolve from './shaders/dissolve.glsl?raw';
import fragment from './shaders/surface.frag.glsl?raw';
import vertex from './shaders/surface.vert.glsl?raw';

/** De combien se voit un côté de la pièce, lu par tout ce qu'il porte. */
export interface Fade {
  value: number;
}

/** Une masse dont la lumière est cuite : son image, s'il y en a une, sa couleur et sa lumière, point par point. */
export function bakedSurface(map: Texture | null, air: Air, fade: Fade, isFloor: boolean): ShaderMaterial {
  const material = new ShaderMaterial({
    vertexShader: baked + vertex,
    fragmentShader: baked + dissolve + fragment,
    uniforms: { ...air, fade, map: { value: map } },
  });
  if (map) material.defines.MAP = '';
  if (isFloor) material.defines.FLOOR = '';
  return material;
}

/** Donne à une matière de three.js le même effacement qu'aux masses cuites. */
export function dissolving<Kind extends Material>(material: Kind, fade: Fade): Kind {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fade = fade;
    shader.fragmentShader = `uniform float fade;\n${dissolve}${shader.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\ndissolve(fade);');
  };
  material.customProgramCacheKey = () => 'dissolving';
  return material;
}
