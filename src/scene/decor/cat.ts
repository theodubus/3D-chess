import { DoubleSide, InstancedBufferGeometry, Mesh, ShaderMaterial, type Texture, type Vector3, Vector4 } from 'three';
import type { Air } from './air';
import baked from './shaders/baked.glsl?raw';
import fur from './shaders/cat.frag.glsl?raw';
import layered from './shaders/cat.vert.glsl?raw';
import dissolve from './shaders/dissolve.glsl?raw';
import flat from './shaders/flat.vert.glsl?raw';
import thin from './shaders/whiskers.frag.glsl?raw';
import type { Fade } from './surface';

/** Le nombre de couches de poil, la peau comprise : de près, puis de loin, où elles se confondent ; et où l'on passe de l'une à l'autre. */
const LAYERS = { near: 26, far: 10, beyond: 2.3 };
/** D'un brin à l'autre, d'une mèche à l'autre, et la longueur du plus long poil, en mètres. */
const HAIR = { STRAND: 0.00115, LOCK: 0.0085, LONGEST: 0.015 };
/** Le temps d'une respiration, en secondes : celle d'un chat qui dort profondément ; et de combien son flanc se soulève, en mètres. */
const BREATH = { seconds: 3.4, swell: 0.0045 };

/** De combien ses poumons sont pleins, de 0 à 1 : il inspire un peu plus vite qu'il ne souffle, puis s'arrête un instant. */
export function breathOf(time: number): number {
  const at = (time / BREATH.seconds) % 1;
  if (at < 0.4) return Math.sin((at / 0.4) * (Math.PI / 2)) ** 2;
  return at < 0.88 ? Math.cos(((at - 0.4) / 0.48) * (Math.PI / 2)) ** 2 : 0;
}

/** Un chat qui dort : sa peau et sa couleur viennent du fichier du décor, son poil se dessine ici. */
export class Cat {
  private readonly geometry = new InstancedBufferGeometry();
  private readonly swell = { value: 0 };
  private readonly layers = { value: LAYERS.near };
  private readonly whiskers: Mesh | undefined;

  /** `wide` : ce que mesure son image, en mètres ; `lamp` : où est la lampe qui fait luire son poil. */
  constructor(
    private readonly skin: Mesh,
    { map, marks, wide, lamp }: { map: Texture | null; marks: Texture | null; wide: number; lamp: Vector3 },
    air: Air,
    fade: Fade,
  ) {
    const { geometry, swell, layers } = this;
    geometry.setIndex(skin.geometry.index);
    for (const [name, values] of Object.entries(skin.geometry.attributes)) geometry.setAttribute(name, values);
    // Le poil dépasse un peu de la peau : sans cette marge, le chat disparaîtrait au bord de l'image.
    geometry.computeBoundingSphere();
    if (geometry.boundingSphere) geometry.boundingSphere.radius += 0.02;
    skin.geometry = geometry;
    const material = new ShaderMaterial({
      vertexShader: baked + layered,
      fragmentShader: dissolve + fur,
      defines: Object.fromEntries(Object.entries({ ...HAIR, WIDE: wide }).map(([name, value]) => [name, value.toFixed(5)])),
      uniforms: { ...air, fade, swell, layers, lamp: { value: lamp }, map: { value: map }, marks: { value: marks } },
    });
    material.alphaToCoverage = true;
    skin.material = material;
    this.whiskers = skin.children.find((part) => part instanceof Mesh);
    if (this.whiskers) {
      this.whiskers.material = new ShaderMaterial({
        vertexShader: flat,
        fragmentShader: baked + dissolve + thin,
        side: DoubleSide,
        uniforms: { ...air, fade, muzzle: { value: new Vector4().fromArray(this.whiskers.userData.light as number[]) } },
      });
    }
  }

  /** Une image du chat à cette heure, vu d'ici. */
  sleep(time: number, eye: Vector3): void {
    const close = eye.distanceTo(this.skin.position) < LAYERS.beyond;
    this.swell.value = BREATH.swell * breathOf(time);
    this.layers.value = close ? LAYERS.near : LAYERS.far;
    this.geometry.instanceCount = this.layers.value;
    // De loin, une moustache plus fine qu'un point ne ferait que scintiller.
    if (this.whiskers) this.whiskers.visible = close;
  }
}
