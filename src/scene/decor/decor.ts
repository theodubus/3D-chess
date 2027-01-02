import type { Color as Camp } from 'chess.js';
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  MathUtils,
  type Object3D,
  PointLight,
  Scene,
  ShaderMaterial,
  SpotLight,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector3,
} from 'three';
import type { Comfort } from '../body';
import { type Air, airOf, shade } from './air';
import { Cat } from './cat';
import { Cushion, type Give } from './cushion';
import { Fire } from './fire';
import { type Kind, partOf, partsOf } from './kinds';
import { type Hand, handsAt } from './long-clock';
import type { DecorPlan, Halo } from './plan';
import beam from './shaders/beam.frag.glsl?raw';
import under from './shaders/beam.vert.glsl?raw';
import { Fades, type Side, seenFrom, sideOf } from './sides';
import { bakedSurface, dissolving } from './surface';

// Au-delà, le grain des images ne se voit plus en biais.
const SHARP = 8;
// De combien la lueur d'une lampe se tient devant elle : le mur d'à côté la couperait.
const AHEAD = 0.3;
// Entre ces deux hauteurs de la caméra, en mètres, le haut des murs se perd dans le noir.
const LID = { from: 2.05, to: 2.55 };

/**
 * Un décor monté depuis sa description et son fichier de modèles : le lieu, ses lumières, et le mobilier des joueurs.
 * Presque toute sa lumière est cuite ; une lampe éclaire la table en direct. Il vit : son feu, son horloge, son chat.
 */
export class Decor {
  /** Le lieu et ses lumières. */
  readonly group = new Group();
  /** La table, sans rien dessus : elle prend la place de celle de la scène. */
  readonly table = new Group();
  readonly background: Color;
  /** Ce que la pièce renvoie sur les joueurs et les pièces ; sans rendu, rien. */
  reflection: Texture | null = null;
  private readonly air: Air;
  private readonly fades = new Fades();
  private readonly masses: { object: Object3D; side: Side }[] = [];
  private readonly moving: { object: Object3D; hand: Hand }[] = [];
  private readonly halos: { sprite: Sprite; at: Vector3; side: Side }[] = [];
  private readonly rims: { light: PointLight; fire: boolean; power: number }[];
  private readonly chair = new Group();
  private readonly pillows: Partial<Record<Camp, Object3D>> = {};
  private readonly cushions: Partial<Record<Camp, Cushion>> = {};
  private fire: Fire | undefined;
  private cat: Cat | undefined;
  private entered = false;

  constructor(model: Object3D, readonly plan: DecorPlan) {
    this.group.name = 'decor';
    this.table.name = 'table-model';
    this.chair.name = 'chair';
    this.background = new Color(plan.background);
    this.air = airOf(plan);
    this.rims = plan.rims.map(({ at, color, power, reach, fire = false }) => {
      const light = new PointLight(color, power, reach);
      light.position.fromArray(at);
      return { light, fire, power };
    });
    for (const object of [...model.children]) this.mount(object, object.userData.kind as Kind);
    this.hang(plan);
    this.group.add(...this.rims.map(({ light }) => light));
  }

  get comfort(): Comfort {
    return this.plan.comfort;
  }

  /** Le siège de ce joueur, et ce qu'il a dans le dos, vus de sa place. */
  seatOf(camp: Camp): Object3D {
    const seat = new Group().add(this.chair.clone());
    const pillow = this.pillows[camp];
    return pillow ? seat.add(pillow) : seat;
  }

  /**
   * Fait passer ce temps, en secondes, puis montre le décor tel qu'on le voit d'ici ; `leans`, de combien se penche le dos
   * de chaque joueur, en degrés, et `now`, l'heure de l'horloge.
   */
  live(seconds: number, eye: Vector3, leans: Partial<Record<Camp, number>> = {}, now = new Date()): void {
    const { air, fades, plan } = this;
    air.time.value += seconds;
    const time = air.time.value;
    // À l'arrivée, rien ne s'efface à vue : les murs qu'on ne verrait pas n'y sont déjà plus.
    fades.follow(seenFrom(eye, plan), this.entered ? seconds : Infinity);
    this.entered = true;
    shade(air, fades);
    air.lid.value = MathUtils.smoothstep(eye.y, LID.from, LID.to);
    for (const { object, side } of this.masses) object.visible = fades.of[side].value > 0;
    for (const { sprite, at, side } of this.halos) {
      sprite.visible = fades.of[side].value > 0;
      sprite.material.opacity = fades.of[side].value;
      sprite.position.copy(eye).sub(at).setLength(AHEAD).add(at);
    }
    const blaze = this.fire?.burn() ?? 0;
    for (const { light, fire, power } of this.rims) light.intensity = fire ? power * blaze : power;
    const hands = handsAt(now, time);
    for (const { object, hand } of this.moving) object.rotation.x = hands[hand];
    this.cat?.sleep(time, eye);
    for (const camp of ['w', 'b'] as const) this.cushions[camp]?.press(leans[camp] ?? Infinity, seconds);
  }

  /** La pièce seule, sans ce qui n'est que lueur, à photographier depuis la table. */
  alone(photograph: (scene: Scene) => Texture): void {
    const { parent } = this.group;
    const lights = [...this.halos.map(({ sprite }) => sprite), ...(this.fire?.tongues ?? []), ...this.masses.flatMap(({ object, side }) => (side === 'lamp' ? [object] : []))];
    for (const light of lights) light.visible = false;
    const scene = new Scene().add(this.group);
    scene.background = this.background;
    this.reflection = photograph(scene);
    for (const light of lights) light.visible = true;
    if (parent) parent.add(this.group);
    else this.group.removeFromParent();
  }

  /** Met un objet du fichier à sa place, avec la matière que demande sa sorte. */
  private mount(object: Object3D, kind: Kind): void {
    for (const { material } of partsOf(object)) if (material.map) material.map.anisotropy = SHARP;
    switch (kind) {
      case 'table':
      case 'chair':
        for (const part of partsOf(object)) part.castShadow = part.receiveShadow = true;
        this[kind].add(object);
        return;
      case 'cushion': {
        const part = partOf(object);
        const { color } = object.userData as { color: Camp };
        part.castShadow = part.receiveShadow = true;
        this.pillows[color] = part;
        this.cushions[color] = new Cushion(part, object.userData as Give);
        return;
      }
      case 'halo':
        this.glimmer(this.plan.halos, partOf(object).material.map);
        return;
      default:
        this.raise(object, kind);
    }
  }

  /** Monte une masse de la pièce, qui s'efface avec son côté. */
  private raise(object: Object3D, kind: Exclude<Kind, 'table' | 'chair' | 'cushion' | 'halo'>): void {
    const { air, plan } = this;
    const side = sideOf(object.userData.side);
    const fade = this.fades.of[side];
    const part = partOf(object);
    // Le fichier n'écrit qu'une fois deux matières pareilles : ce qui s'efface avec un mur a la sienne.
    const material = (part.material = part.material.clone());
    if (kind === 'surface' || kind === 'floor') part.material = bakedSurface(material.map, air, fade, kind === 'floor') as never;
    else if (kind === 'glow') material.color.multiplyScalar(object.userData.gain as number);
    // Des images que le fichier ne sait pas nommer : elles y sont à la place de la rugosité.
    const other = 'roughnessMap' in material ? material.roughnessMap : null;
    if (kind === 'glow' || kind === 'plain') dissolving(material, fade);
    if (kind === 'beam') part.material = this.beamOf(fade) as never;
    if (kind === 'logs' && plan.fire) this.fire = new Fire(part, other, plan.fire, air, fade);
    if (kind === 'cat') {
      const { wide, lamp } = object.userData as { wide: number; lamp: number[] };
      this.cat = new Cat(part, { map: material.map, marks: other, wide, lamp: new Vector3().fromArray(lamp) }, air, fade);
    }
    const { hand } = object.userData as { hand?: Hand };
    if (hand) this.moving.push({ object, hand });
    this.masses.push({ object, side });
    this.group.add(object);
  }

  private beamOf(fade: { value: number }): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader: under,
      fragmentShader: beam,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { fade },
    });
  }

  private glimmer(halos: readonly Halo[], map: Texture | null): void {
    for (const { at, side, width, color, light } of halos) {
      const sprite = new Sprite(new SpriteMaterial({ map, color: new Color(color).multiplyScalar(light), blending: AdditiveBlending, transparent: true, depthWrite: false }));
      sprite.scale.setScalar(width);
      this.halos.push({ sprite, at: new Vector3().fromArray(at), side: sideOf(side) });
      this.group.add(sprite);
    }
  }

  /** La lampe de la table : elle porte l'ombre des mains et des pièces. */
  private hang({ lamp: { at, color, power, angle, penumbra } }: DecorPlan): void {
    const spot = new SpotLight(color, power, 0, angle, penumbra);
    spot.name = 'table-lamp';
    spot.position.fromArray(at);
    spot.target.position.copy(spot.position).setY(0);
    spot.castShadow = true;
    spot.shadow.mapSize.set(2048, 2048);
    spot.shadow.camera.near = 0.3;
    spot.shadow.camera.far = 2.8;
    // Sans ces décalages, une surface éclairée s'ombre elle-même par bandes ; plus grands, ils décolleraient les pièces de leur ombre.
    spot.shadow.normalBias = 0.004;
    spot.shadow.bias = -0.0004;
    spot.shadow.radius = 2.5;
    this.group.add(spot, spot.target);
  }
}
