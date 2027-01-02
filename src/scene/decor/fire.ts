import { AdditiveBlending, DoubleSide, type Mesh, PlaneGeometry, ShaderMaterial, type Texture, Vector3, Mesh as Sheet } from 'three';
import type { Air } from './air';
import type { FirePlan } from './plan';
import dissolve from './shaders/dissolve.glsl?raw';
import flat from './shaders/flat.vert.glsl?raw';
import logs from './shaders/logs.frag.glsl?raw';
import placed from './shaders/logs.vert.glsl?raw';
import tongues from './shaders/tongues.frag.glsl?raw';
import type { Fade } from './surface';

/** De combien le feu éclaire à cet instant : autour de 1, d'autant plus loin qu'il vacille. */
export function flicker(time: number, { waver, pace }: Pick<FirePlan, 'waver' | 'pace'>): number {
  const at = time * pace;
  return 1 + waver * (0.1 * Math.sin(3.7 * at) + 0.07 * Math.sin(9.1 * at + 1) + 0.05 * Math.sin(14.3 * at + 2));
}

/** Un feu de bois : ses bûches viennent du fichier du décor, ses flammes se dessinent ici, entre elles. */
export class Fire {
  /** Les flammes, à cacher quand la pièce se reflète : elles n'éclairent que par la lumière cuite. */
  readonly tongues: Sheet<PlaneGeometry, ShaderMaterial>[];
  private readonly power = { value: 1 };

  constructor(
    wood: Mesh,
    bark: Texture | null,
    private readonly plan: FirePlan,
    private readonly air: Air,
    fade: Fade,
  ) {
    const { time, ember } = air;
    wood.material = new ShaderMaterial({
      vertexShader: placed,
      fragmentShader: dissolve + logs,
      side: DoubleSide,
      uniforms: {
        time,
        ember,
        fade,
        bark: { value: bark },
        power: this.power,
        coals: { value: plan.coals },
        flames: { value: plan.flames.map((at) => new Vector3().fromArray(at)) },
      },
    });
    this.tongues = plan.tongues.map(({ x, z, wide, tall, foot }, rank) => {
      const high = 0.8875 * tall;
      const material = new ShaderMaterial({
        vertexShader: flat,
        fragmentShader: tongues,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        uniforms: { time, fade, power: { value: 1 }, seed: { value: 3.7 * rank } },
      });
      const sheet = new Sheet(new PlaneGeometry(wide, high), material);
      sheet.position.set(x, foot + high / 2, z);
      return sheet;
    });
    wood.add(...this.tongues);
  }

  /** Une image du feu, à l'heure du décor ; rend la lumière qu'il donne. */
  burn(): number {
    const { plan, air } = this;
    const beat = flicker(air.time.value, plan);
    air.flame.value = plan.light * beat;
    this.power.value = beat * Math.sqrt(plan.light);
    this.tongues.forEach(({ material: { uniforms } }, rank) => {
      Object.assign(uniforms.power ?? {}, { value: beat * (plan.tongues[rank]?.bright ?? 0) });
    });
    return air.flame.value;
  }
}
