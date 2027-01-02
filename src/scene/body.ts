import { Group, MathUtils, MeshStandardMaterial, type Object3D, Quaternion, type SkinnedMesh, Vector3 } from 'three';
import { Arm, type Cover, type HandPosture, PULP, type Side, depthUnder } from './arm';
import type { Barrier } from './grasp';
import { MIDDLE } from './habits';
import { bendLimb, facing } from './limb';
import { type Frame, addFingertips, around, boundTurns, frameOf, isSkinned, readSkin, turnBone } from './skeleton';
import { Trunk } from './trunk';

/** Ce que fait le corps entier à un instant : la même posture donne toujours la même image. */
export interface Posture {
  right: HandPosture;
  left: HandPosture;
  /** De combien le dos se penche de lui-même, en degrés ; il se penche plus si une main va loin. */
  lean: number;
  /** Ce que regarde la tête. */
  gaze: Vector3;
  /** L'air dans la poitrine, de 0 à 1. */
  breath: number;
}

/** Comment un siège laisse se tenir qui y est assis. */
export interface Comfort {
  /** De combien le dos se penche au repos, en degrés : négatif, il s'adosse. */
  lean: number;
  /** De combien le bassin bascule en arrière, en degrés, quand le dos s'abandonne à ce qui le porte. */
  tilt: number;
  /** De combien le bassin se soulève au plus, en mètres, pour que le dos aille loin. */
  rise: number;
}

/** Au bord d'une chaise, sans rien dans le dos. */
export const UPRIGHT: Comfort = { lean: 10, tilt: 0, rise: 0.125 };

/** Où sont ses hanches : assis au bord de sa chaise, le ventre près de la table. */
const HIPS = new Vector3(0, 0.516, 0.62);

/** À peu près où est l'épaule droite d'un joueur au repos. */
export const SHOULDER = new Vector3(0.16, 1.0, HIPS.z - 0.05);

/** De combien le dos se penche au plus, en degrés. */
export const MOST_LEAN = 55;
// Qui va loin se soulève de sa chaise : les hanches montent et avancent d'autant, en mètres, et le
// bassin bascule d'autant, en degrés, quand le dos se penche entre ces deux angles. Plus tard, ou plus vite, la tête
// plongerait avec le dos, puis remonterait avec les hanches.
const RISE = { forward: 0.042, tilt: 11, from: 14, to: 60 };
// Entre ces deux angles, le dos s'abandonne à ce qui le porte, et le bassin bascule avec lui.
const RECLINE = { from: 0, to: -20 };
// De combien les pieds reculent sous la chaise, pour ne pas toucher ceux d'en face.
const FEET = new Vector3(0, 0, 0.07);
// La hauteur de la cheville quand le pied est à plat.
const ANKLE = 0.0945;
// La part de l'inclinaison que prend chaque os du dos, de la taille aux épaules.
const SHARES = [0.45, 0.3, 0.25] as const;
// L'épaule de la main qui va loin s'avance, jusqu'à cet angle, en radians.
const SHRUG = 0.4;
// Ce que fait une inspiration : le dos se redresse, en degrés, et les épaules montent, en radians.
const BREATH = { back: 2.2, up: 0.06 };
/** Où est le menton d'un joueur qui regarde l'échiquier, le dos un peu penché. */
export const CHIN = new Vector3(0, 1.0, 0.31);
// Le menton, vu de l'os de la tête.
const JAW = new Vector3(0, -0.005, 0.078);
// Un menton posé sur une main ne tourne presque plus : le regard ne fait que cette part de son chemin.
const PROPPED = 0.25;
// Un bras qui va chercher ne se tend pas tout à fait : passé cette part, le dos se penche.
const COMFORT = 0.94;

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

// De quoi calculer sans rien créer : une main qui cherche son chemin passe ici des milliers de fois.
const chest: Frame = { at: new Vector3(), turn: new Quaternion() };
const bent = new Quaternion();
const [step, shoulder] = [new Vector3(), new Vector3()];

/** Une jambe : ses os, où ils étaient dans la pose du modèle, et où se pose la cheville. */
interface Leg {
  thigh: Object3D;
  shin: Object3D;
  foot: Object3D;
  root: Frame;
  knee: Frame;
  ankle: Frame;
  ground: Vector3;
}

/**
 * Un corps assis : la maille du modèle de Quaternius, menée par un squelette dont on ne fait
 * que tourner les os. Il ne garde rien d'un instant à l'autre.
 */
export class Body extends Group {
  private readonly arms: Record<Side, Arm>;
  private readonly spine: { bone: Object3D; rest: Quaternion }[];
  private readonly neck: Object3D;
  private readonly head: Object3D;
  private readonly hips: Object3D;
  /** Le bassin d'un joueur bien assis. */
  private readonly seated: Frame;
  /** Ce qui porte le bassin, et ne bouge jamais ; puis son demi-tour, défait. */
  private readonly above: Frame;
  private readonly unturned: Quaternion;
  private readonly legs: Leg[];
  private readonly trunk: Trunk;
  /** Où sont les os du dos et de la tête dans la dernière posture. */
  private readonly frames = new Map<Object3D, Frame>();
  /** La dernière posture de chaque main, et où elle met le poignet : ses doigts y sont déjà fermés. */
  private readonly closed: Partial<Record<Side, { hand: HandPosture; wrist: Vector3 }>> = {};
  /** Le cou au repos, vu du joueur, puis vu de la poitrine. */
  private readonly neckRest: Quaternion;
  private readonly neckLocal: Quaternion;

  constructor(
    model: Object3D,
    colors: Record<string, number>,
    readonly comfort: Comfort = UPRIGHT,
  ) {
    super();
    this.name = 'body';
    this.add(model);
    // Le modèle regarde vers les z positifs : il se tourne vers l'échiquier.
    model.rotation.y = Math.PI;
    const bones = new Map<string, Object3D>();
    let bound = new Map<string, Quaternion>();
    model.traverse((part) => {
      part.quaternion.normalize();
      bones.set(part.name, part);
      if (!isSkinned(part)) return;
      dress(part, colors);
      bound = boundTurns(part);
    });
    const skin = readSkin(model);
    this.trunk = new Trunk(model);
    for (const tip of addFingertips(skin, PULP)) bones.set(tip.name, tip);
    const bone = (name: string) => {
      const found = bones.get(`DEF-${name}`);
      if (!found) throw new Error(`os absent du modèle : ${name}`);
      return found;
    };
    const boundTurn = (name: string) => bound.get(`DEF-${name}`) ?? new Quaternion();

    const hips = bone('hips');
    model.position.add(HIPS.clone().sub(this.frameOf(hips).at));
    this.arms = {
      right: new Arm(bone, 'right', boundTurn('upper_armR'), skin),
      left: new Arm(bone, 'left', boundTurn('upper_armL'), skin),
    };
    this.neck = bone('neck');
    this.head = bone('head');
    this.hips = hips;
    this.seated = this.frameOf(hips);
    this.above = this.frameOf(hips.parent ?? this);
    this.unturned = this.above.turn.clone().invert();
    this.spine = ['spine001', 'spine002', 'spine003'].map((name) => ({
      bone: bone(name),
      rest: this.frameOf(bone(name)).turn,
    }));
    this.neckRest = this.frameOf(this.neck).turn;
    this.neckLocal = this.neck.quaternion.clone();
    this.legs = ['L', 'R'].map((mark) => {
      const [thigh, shin, foot] = [bone(`thigh${mark}`), bone(`shin${mark}`), bone(`foot${mark}`)];
      const [root, knee, ankle] = [this.frameOf(thigh), this.frameOf(shin), this.frameOf(foot)];
      const ground = ankle.at.clone().add(FEET).setY(ANKLE);
      return { thigh, shin, foot, root, knee, ankle, ground };
    });
  }

  /**
   * Prend cette posture : le dos se penche juste assez pour chaque main, mais pas moins que `least`, en degrés, et les
   * bras font le reste.
   */
  pose(posture: Posture, least = -Infinity): void {
    this.attempt(posture, least);
    for (const leg of this.legs) this.bendLeg(leg);
  }

  /**
   * Prend cette posture sans ses jambes : assez pour savoir ce que touchent ses mains, et plus vite.
   * `pose` remet tout en place.
   */
  attempt(posture: Posture, least = -Infinity): void {
    this.closeFor(posture);
    const wrists = this.wristsFor(posture);
    const yaw = this.yawFor(wrists, posture);
    const lean = Math.max(least, this.leanFor(wrists, yaw, posture));
    // Une inspiration redresse le dos d'un rien, et hausse les épaules.
    const chest = this.bendBack(lean, yaw, BREATH.back * posture.breath);
    const propped = Math.max(posture.right.chin, posture.left.chin);
    const gaze = posture.gaze.clone().lerp(MIDDLE, propped * (1 - PROPPED));
    const moved = this.turnHead(chest, gaze).sub(CHIN);
    for (const side of ['right', 'left'] as const) {
      const wrist = wrists[side].addScaledVector(moved, posture[side].chin);
      this.arms[side].reach(chest, shrugFor(lean), wrist, posture[side], BREATH.up * posture.breath);
    }
  }

  /** De combien le dos se penche dans cette posture, en degrés. */
  leanOf(posture: Posture): number {
    const wrists = this.wristsFor(posture);
    return this.leanFor(wrists, this.yawFor(wrists, posture), posture);
  }

  /**
   * Montre des points de la peau de cet avant-bras et de sa main, dans la dernière posture, tant que
   * `seen` ne rend pas vrai. `near` dit, d'une boule qui en contient une part, s'il faut la regarder ; `fore`, si c'est
   * l'avant-bras, qui passe en dernier.
   */
  feel(side: Side, seen: (at: Vector3) => unknown, near?: (center: Vector3, radius: number, fore: boolean) => boolean): void {
    this.arms[side].feel(seen, near);
  }

  /** La place que prennent cet avant-bras et sa main dans la dernière posture ; la suivante ne la change pas. */
  coverOf(side: Side): Cover {
    return this.arms[side].cover;
  }

  /** De combien ce poignet se casse dans la dernière posture, en radians. */
  strainOf(side: Side): number {
    return this.arms[side].strain;
  }

  /**
   * De combien se casserait ce poignet dans cette posture, en radians, pour chacune de ces hauteurs du coude : elles ne
   * changent ni le dos ni les doigts, et s'essaient ainsi toutes d'un coup.
   */
  strainsFor(posture: Posture, side: Side, elbows: readonly number[]): number[] {
    const wrists = this.wristsFor(posture);
    const yaw = this.yawFor(wrists, posture);
    const lean = this.leanFor(wrists, yaw, posture);
    return this.arms[side].strainsFor(this.chestFor(lean, yaw), shrugFor(lean), wrists[side], posture[side], elbows);
  }

  /** De combien un point est enfoncé dans cet avant-bras et sa main, dans la dernière posture. */
  depthAt(side: Side, at: Vector3): number {
    return depthUnder(this.arms[side].cover, at);
  }

  /** De combien un point est enfoncé dans le tronc ou la tête, dans la dernière posture. */
  trunkDepthAt(at: Vector3): number {
    return this.trunk.depthAt(at, this.frames);
  }

  /** Vrai si cette boule touche peut-être le tronc ou la tête, dans la dernière posture. */
  trunkNear(center: Vector3, radius: number): boolean {
    return this.trunk.near(center, radius, this.frames);
  }

  /** Les parts du tronc et de la tête, qu'une main ne traverse pas, là où la dernière posture les met. */
  get trunkParts(): Barrier[] {
    return this.trunk.barriers(this.frames);
  }

  /** Où vont les poignets pour que les doigts pincent les points demandés, sans que ceux-ci se ferment. */
  private wristsFor(posture: Posture): Record<Side, Vector3> {
    const wristFor = (side: Side) => {
      const { [side]: hand } = posture;
      const last = this.closed[side];
      if (last?.hand === hand) return last.wrist.clone();
      return hand.grip.clone().sub(this.arms[side].pinched(hand).applyQuaternion(hand.turn));
    };
    return { right: wristFor('right'), left: wristFor('left') };
  }

  /** Ferme les doigts de chaque main sur le point qu'elle pince. */
  private closeFor(posture: Posture): void {
    const wrists = this.wristsFor(posture);
    for (const side of ['right', 'left'] as const) {
      const { [side]: hand } = posture;
      // Chercher un chemin ne bouge qu'une main : l'autre n'a pas à se refermer à chaque essai.
      if (this.closed[side]?.hand === hand) continue;
      this.arms[side].close(hand);
      this.closed[side] = { hand, wrist: wrists[side] };
    }
  }

  /** De combien le dos tourne, en radians : vers la gauche quand la main droite y va, et de ce qu'une main demande de plus. */
  private yawFor({ right, left }: Record<Side, Vector3>, posture: Posture): number {
    const toward = (x: number, z: number) => Math.max(0, Math.atan2(0.02 - x, HIPS.z + 0.05 - z));
    const followed = clampSoft(0.75 * (toward(right.x, right.z) - toward(-left.x, left.z)));
    return followed + (posture.right.twist ?? 0) + (posture.left.twist ?? 0);
  }

  /** Met dans `at` où est le bassin quand le dos se penche ainsi, et dans `turn` comment il se tourne. */
  private hipsFor(lean: number, { at, turn }: Frame): void {
    const { tilt, rise } = this.comfort;
    const risen = MathUtils.smoothstep(lean, RISE.from, RISE.to);
    const sunk = 1 - MathUtils.smoothstep(lean, RECLINE.to, RECLINE.from);
    at.copy(this.seated.at).add(step.set(0, rise * risen, -RISE.forward * risen));
    turn.setFromAxisAngle(X, MathUtils.degToRad(tilt * sunk - RISE.tilt * risen)).multiply(this.seated.turn);
  }

  /** Assied le bassin, ou le soulève si le dos se penche loin, et rend où il est. */
  private settle(lean: number): Frame {
    const { at, turn } = { at: new Vector3(), turn: new Quaternion() };
    this.hipsFor(lean, { at, turn });
    this.hips.position.copy(at).sub(this.above.at).applyQuaternion(this.unturned);
    this.hips.quaternion.copy(this.unturned).multiply(turn);
    this.frames.set(this.hips, { at, turn });
    return { at, turn };
  }

  /** Penche et tourne le dos, un peu à chaque os, et rend le repère de la poitrine. */
  private bendBack(lean: number, yaw: number, back = 0): Frame {
    let frame = this.settle(lean);
    let share = 0;
    this.spine.forEach(({ bone, rest }, index) => {
      share += SHARES[index] ?? 0;
      const bent = around(Y, share * yaw).multiply(
        around(X, -MathUtils.degToRad(share * (lean - back))),
      );
      frame = turnBone(bone, frame, bent.multiply(rest));
      this.frames.set(bone, frame);
    });
    return frame;
  }

  /** Où `bendBack` mettrait la poitrine, sans rien bouger : le dos essaie ainsi plusieurs inclinaisons. */
  private chestFor(lean: number, yaw: number): Frame {
    const { at, turn } = chest;
    this.hipsFor(lean, chest);
    let share = 0;
    this.spine.forEach(({ bone, rest }, index) => {
      share += SHARES[index] ?? 0;
      at.add(step.copy(bone.position).applyQuaternion(turn));
      turn.setFromAxisAngle(Y, share * yaw).multiply(bent.setFromAxisAngle(X, -MathUtils.degToRad(share * lean))).multiply(rest);
    });
    return chest;
  }

  /** Le dos se penche juste assez pour que chaque bras y arrive sans se tendre, et reste penché si une main le demande. */
  private leanFor(wrists: Record<Side, Vector3>, yaw: number, { lean: easy, right, left }: Posture): number {
    /** De combien l'épaule la plus loin de ce qu'elle cherche est trop loin, en mètres. */
    const missing = (lean: number) => {
      const chest = this.chestFor(lean, yaw);
      const forward = shrugFor(lean);
      const missed = (side: Side) => {
        const { [side]: arm } = this.arms;
        const { [side]: wrist } = wrists;
        return arm.shoulderFor(chest, wrist, forward, shoulder).distanceTo(wrist) - COMFORT * (arm.lengths[0] + arm.lengths[1]);
      };
      return Math.max(missed('right'), missed('left'));
    };
    const least = crossing(missing, -30, MOST_LEAN);
    // Un passage arrondi d'une règle à l'autre : le dos ne part pas d'un coup sec.
    const soft = 4;
    return Math.max(easy + soft * Math.log1p(Math.exp((least - easy) / soft)), right.lean, left.lean);
  }

  /** Tourne la tête vers ce qu'elle regarde, et rend où est le menton. */
  private turnHead(chest: Frame, gaze: Vector3): Vector3 {
    // Le cou se redresse à moitié : on ne lit pas l'échiquier le menton dans la poitrine.
    const carried = chest.turn.clone().multiply(this.neckLocal);
    const neck = turnBone(this.neck, chest, carried.slerp(this.neckRest, 0.45));
    const { at } = frameOf(this.head, neck);
    const ahead = new Vector3(0, 0, 1).applyQuaternion(chest.turn);
    // La tête fait les trois quarts du chemin ; les yeux feraient le reste.
    const look = gaze.clone().sub(at).normalize().lerp(ahead, 0.25);
    const head = turnBone(this.head, neck, facing(look).multiply(around(Y, Math.PI)));
    this.frames.set(this.neck, neck).set(this.head, head);
    return JAW.clone().applyQuaternion(head.turn).add(head.at);
  }

  /** Le genou se plie pour laisser le pied à plat sur le sol, où que soit le bassin. */
  private bendLeg({ thigh, shin, foot, root, knee, ankle, ground }: Leg): void {
    const lengths = [shin.position.length(), foot.position.length()] as const;
    const hips = this.frameOf(this.hips);
    const pole = knee.at.clone().sub(root.at.clone().lerp(ankle.at, 0.5));
    const limb = bendLimb(frameOf(thigh, hips).at, ground, lengths, pole);
    const swung = (from: Vector3, to: Vector3, a: Vector3, b: Vector3) =>
      new Quaternion().setFromUnitVectors(
        to.clone().sub(from).normalize(),
        b.clone().sub(a).normalize(),
      );
    const upper = turnBone(
      thigh,
      hips,
      swung(root.at, knee.at, limb.root, limb.joint).multiply(root.turn),
    );
    const lower = turnBone(
      shin,
      upper,
      swung(knee.at, ankle.at, limb.joint, limb.end).multiply(knee.turn),
    );
    turnBone(foot, lower, ankle.turn);
  }

  /** Le repère d'un os, de proche en proche depuis le joueur. */
  private frameOf(bone: Object3D): Frame {
    if (bone === this || !bone.parent) return { at: new Vector3(), turn: new Quaternion() };
    return frameOf(bone, this.frameOf(bone.parent));
  }
}

/**
 * Où une fonction qui décroît passe par zéro, entre deux bornes : à la borne la plus proche, si elle
 * n'y passe pas. Une corde qui ne garde pas deux fois le même bout y arrive en six pas.
 */
function crossing(value: (at: number) => number, from: number, to: number): number {
  let [low, high] = [{ at: from, value: value(from) }, { at: to, value: value(to) }];
  if (low.value <= 0) return from;
  if (high.value >= 0) return to;
  let kept: 'low' | 'high' | undefined;
  for (let turn = 0; turn < 6; turn += 1) {
    const at = low.at + ((high.at - low.at) * low.value) / (low.value - high.value);
    const next = { at, value: value(at) };
    if (next.value > 0) {
      low = next;
      if (kept === 'high') high.value /= 2;
      kept = 'high';
    } else {
      high = next;
      if (kept === 'low') low.value /= 2;
      kept = 'low';
    }
  }
  return high.at;
}

/** Le dos ne se tourne pas à l'infini : au-delà d'un tiers de tour, il s'arrête en douceur. */
function clampSoft(yaw: number): number {
  const most = 0.75;
  return most * Math.tanh(yaw / most);
}

/** De combien l'épaule s'avance quand le dos se penche ainsi, en radians. */
function shrugFor(lean: number): number {
  return SHRUG * MathUtils.smoothstep(lean, 0, MOST_LEAN);
}

/** Les couleurs de la scène, et une ombre. */
function dress(mesh: SkinnedMesh, colors: Record<string, number>): void {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // three.js garderait la place de la première posture pour décider si le corps se voit.
  mesh.frustumCulled = false;
  if (mesh.material instanceof MeshStandardMaterial) {
    // Deux corps ont les mêmes matières à la lecture : chacun garde les siennes.
    const material = mesh.material.clone();
    material.color.set(colors[material.name] ?? 0xffffff);
    material.roughness = 0.7;
    mesh.material = material;
  }
}
