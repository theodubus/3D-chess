import {
  Group,
  MathUtils,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SkinnedMesh,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import model from './assets/player.glb?inline';
import { type Limb, bendLimb, facing } from './limb';
import { diveFor, handTurn, yawFor } from './mannequin';
import type { Player, Pose, Posture } from './player';

/** De combien le dos se penche, en degrés, depuis sa pose assise : à l'aise, au plus droit, au plus loin. */
export const BACK = { easy: 2, least: -12, most: 56 } as const;

// Où s'assied le modèle : il recule sur la chaise, et descend jusqu'à son assise.
const SEAT = new Vector3(0, -0.0258, 0.37);
// La part de l'inclinaison que prend chaque os du dos, de la taille aux épaules.
const SHARES = [0.45, 0.3, 0.25] as const;
// L'épaule de la main qui joue s'avance avec le dos, jusqu'à cet angle, en radians.
const SHRUG = 0.4;
// Ce dos-ci tourne plus que celui du mannequin : son épaule part de plus loin.
const TWIST = 1.5;
// Vers sa droite, il tourne à peine : l'épaule qui joue reculerait, et son coude avec elle.
const BACKWARD = -0.05;
// Un bras qui va chercher ne se tend pas tout à fait : passé cette part, le dos se penche.
const COMFORT = 0.94;
// Où se pose l'autre main : à gauche de l'échiquier, assez loin pour que le coude reste devant.
const OTHER_GRIP = new Vector3(-0.35, 0.757, 0.14);

// Le point que pincent les doigts, vu du poignet d'une main droite, la paume vers le bas et
// les doigts vers les z négatifs.
const PINCH = {
  grab: new Vector3(-0.03, -0.083, -0.135),
  flat: new Vector3(-0.03, -0.05, -0.15),
} as const;
// Où va le bout de chaque doigt autour de ce point, les deux derniers repliés sous la paume, et
// de combien se plie sa dernière phalange.
const FINGERS = [
  { name: 'f_index', tip: [-0.004, 0, 1], hook: 0.3 },
  { name: 'f_middle', tip: [0.02, 0.001, 1], hook: 0.3 },
  { name: 'f_ring', tip: [0.041, 0.03, 0.6], hook: 0.5 },
  { name: 'f_pinky', tip: [0.06, 0.046, 0], hook: 0.5 },
  { name: 'thumb', tip: [-0.006, 0, -1], hook: 0.15 },
] as const;
// L'épaisseur de la pulpe des doigts, en mètres.
const PULP = 0.008;

const COLORS: Record<string, number> = { M_Main: 0x3f6b73, M_Joints: 0xd9c7a8 };

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

/** Où est un os et comment il est tourné, vu du joueur. */
interface Frame {
  at: Vector3;
  turn: Quaternion;
}

/** Le repère d'un os, d'après celui de son parent. */
function frameOf(bone: Object3D, { at, turn }: Frame): Frame {
  return {
    at: bone.position.clone().applyQuaternion(turn).add(at),
    turn: turn.clone().multiply(bone.quaternion),
  };
}

/** Tourne un os, sans le déplacer, jusqu'à cette orientation vue du joueur. */
function turnBone(bone: Object3D, parent: Frame, turn: Quaternion): Frame {
  bone.quaternion.copy(parent.turn).invert().multiply(turn);
  return frameOf(bone, parent);
}

function around(axis: Vector3, radians: number): Quaternion {
  return new Quaternion().setFromAxisAngle(axis, radians);
}

/** L'axe d'un coude : les os de ce squelette suivent leur y, et se plient autour de leur x. */
function hingeOf({ root, joint, end }: Limb): Vector3 {
  return joint.clone().sub(root).cross(end.clone().sub(joint)).normalize();
}

/** L'orientation d'un os couché de `from` vers `to`, qui se plie autour de `hinge`. */
function laid(from: Vector3, to: Vector3, hinge: Vector3): Quaternion {
  const along = to.clone().sub(from).normalize();
  const front = hinge.clone().cross(along).normalize();
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(along.clone().cross(front), along, front),
  );
}

/** Un bras du squelette et sa main ; `side` vaut 1 à droite, -1 à gauche. */
class Arm {
  readonly lengths: readonly [number, number];
  private readonly collar: Object3D;
  private readonly collarRest: Quaternion;
  private readonly upper: Object3D;
  private readonly fore: Object3D;
  private readonly hand: Object3D;
  private readonly fingers: [Object3D, Object3D, Object3D, Object3D][];
  /** La main du squelette, dans une main qui a la paume en bas et les doigts vers l'avant. */
  private readonly grasp: Quaternion;

  constructor(
    bone: (name: string) => Object3D,
    private readonly side: 1 | -1,
  ) {
    const mark = side === 1 ? 'R' : 'L';
    this.collar = bone(`shoulder${mark}`);
    this.collarRest = this.collar.quaternion.clone();
    this.upper = bone(`upper_arm${mark}`);
    this.fore = bone(`forearm${mark}`);
    this.hand = bone(`hand${mark}`);
    this.lengths = [this.fore.position.length(), this.hand.position.length()];
    this.fingers = FINGERS.map(({ name }) => [
      bone(`${name}01${mark}`),
      bone(`${name}02${mark}`),
      bone(`${name}03${mark}`),
      bone(`${name}03${mark}-tip`),
    ]);
    this.grasp = new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(
        new Vector3(0, side, 0),
        new Vector3(0, 0, -1),
        new Vector3(-side, 0, 0),
      ),
    );
  }

  /** Ferme les doigts, et rend le point qu'ils pincent, vu d'une main à la paume en bas. */
  close(flat: number, open: number, held: number): Vector3 {
    const pinch = PINCH.grab.clone().lerp(PINCH.flat, flat);
    // Le pouce et l'index se font face à la même hauteur, si fort que plonge la main.
    const ahead = new Vector3(0, 0, -1).applyQuaternion(around(X, diveFor(flat)));
    const palm: Frame = { at: new Vector3(), turn: this.grasp };
    const tips = this.fingers.map((bones, index) => {
      const { tip, hook } = FINGERS[index] ?? FINGERS[0];
      const [x, y, before] = tip;
      const gap = held + PULP / 2 + 0.016 * open;
      const target = pinch
        .clone()
        .add(new Vector3(x, (1 - flat) * y + 0.004 * open, 0))
        .addScaledVector(ahead, before * gap);
      const pole = before === -1 ? new Vector3(-1, -0.4, 0.5) : new Vector3(0, 0.8, -1);
      target.x *= this.side;
      pole.x *= this.side;
      return curl(bones, palm, target, hook, pole);
    });
    const [index = new Vector3(), , , , thumb = index] = tips;
    return index.clone().add(thumb).multiplyScalar(0.5);
  }

  /** Avance l'épaule de tant de radians vers ce que cherche le poignet, et rend où elle est. */
  shrug(chest: Frame, wrist: Vector3, forward: number): { collar: Frame; shoulder: Vector3 } {
    const turn = chest.turn.clone().multiply(this.collarRest);
    const { at } = turnBone(this.collar, chest, turn);
    const along = this.upper.position.clone().applyQuaternion(turn);
    const axis = along.cross(wrist.clone().sub(at)).normalize();
    const collar = turnBone(this.collar, chest, around(axis, forward).multiply(turn));
    return { collar, shoulder: frameOf(this.upper, collar).at };
  }

  /** Amène le poignet à `wrist`, la main tournée comme `turn`. */
  reach(chest: Frame, forward: number, wrist: Vector3, turn: Quaternion, elbow: Vector3): Limb {
    const { collar, shoulder } = this.shrug(chest, wrist, forward);
    const limb = bendLimb(shoulder, wrist, this.lengths, elbow);
    const hinge = hingeOf(limb);
    const upper = turnBone(this.upper, collar, laid(limb.root, limb.joint, hinge));
    const straight = laid(limb.joint, limb.end, hinge);
    const hand = turn.clone().multiply(this.grasp);
    // L'avant-bras prend la moitié de la torsion : le poignet ne se tord pas seul.
    const { y, w } = straight.clone().invert().multiply(hand);
    const twist = MathUtils.euclideanModulo(2 * Math.atan2(y, w) + Math.PI, 2 * Math.PI) - Math.PI;
    const fore = turnBone(this.fore, upper, straight.multiply(around(Y, twist / 2)));
    const end = turnBone(this.hand, fore, hand);
    return { root: upper.at, joint: fore.at, end: end.at };
  }
}

/** Plie un doigt de trois os jusqu'à `target`, et rend où est allé son bout. */
function curl(
  [first, middle, last, end]: [Object3D, Object3D, Object3D, Object3D],
  parent: Frame,
  target: Vector3,
  hook: number,
  pole: Vector3,
): Vector3 {
  // Les deux dernières phalanges, l'une pliée sur l'autre, comptent pour un seul os.
  const along = last.position.length() + end.position.length() * Math.cos(hook);
  const across = end.position.length() * Math.sin(hook);
  const root = frameOf(first, parent).at;
  const lengths = [middle.position.length(), Math.hypot(along, across)] as const;
  const limb = bendLimb(root, target, lengths, pole);
  const hinge = hingeOf(limb);
  const one = turnBone(first, parent, laid(limb.root, limb.joint, hinge));
  const chord = laid(limb.joint, limb.end, hinge);
  const two = turnBone(middle, one, chord.multiply(around(X, -Math.atan2(across, along))));
  const three = turnBone(last, two, two.turn.clone().multiply(around(X, hook)));
  return frameOf(end, three).at;
}

/**
 * Un joueur assis, fait d'un modèle de Quaternius : une maille, menée par un squelette dont
 * on ne fait que tourner les os. Il ne garde rien d'un instant à l'autre : la même posture
 * donne la même image.
 */
export class RiggedPlayer extends Group implements Player {
  /** La longueur du bras et celle de l'avant-bras, lues sur le squelette. */
  readonly arm: readonly [number, number];
  private readonly right: Arm;
  private readonly left: Arm;
  private readonly spine: { bone: Object3D; rest: Quaternion }[];
  private readonly neck: Object3D;
  private readonly head: Object3D;
  /** Le bassin, qui ne bouge pas. */
  private readonly hips: Frame;
  /** Le cou au repos, vu du joueur, puis vu de la poitrine. */
  private readonly neckRest: Quaternion;
  private readonly neckLocal: Quaternion;

  constructor(body: Object3D) {
    super();
    this.name = 'rigged-player';
    this.add(body);
    // Le modèle regarde vers les z positifs : il se tourne vers l'échiquier.
    body.rotation.y = Math.PI;
    body.position.copy(SEAT);
    body.traverse((part) => {
      part.quaternion.normalize();
      if (isSkinned(part)) dress(part);
    });
    const bone = (name: string) => {
      const found = body.getObjectByName(`DEF-${name}`);
      if (!found) throw new Error(`os absent du modèle : ${name}`);
      return found;
    };
    addFingertips(body);

    this.right = new Arm(bone, 1);
    this.left = new Arm(bone, -1);
    this.arm = this.right.lengths;
    this.neck = bone('neck');
    this.head = bone('head');
    const hips = bone('hips');
    this.hips = this.frameOf(hips);
    this.spine = ['spine001', 'spine002', 'spine003'].map((name) => ({
      bone: bone(name),
      rest: this.frameOf(bone(name)).turn,
    }));
    this.neckRest = this.frameOf(this.neck).turn;
    this.neckLocal = this.neck.quaternion.clone();
    for (const side of ['L', 'R']) {
      this.bendLeg(bone(`thigh${side}`), bone(`shin${side}`), bone(`foot${side}`));
    }
  }

  /** Prend cette posture : le dos se penche juste assez, et le bras fait le reste. */
  pose({ grip, flat, open, held, gaze }: Posture): Pose {
    const turn = handTurn(grip, flat, 1);
    const pinch = this.right.close(flat, open, held).applyQuaternion(turn);
    const wrist = grip.clone().sub(pinch);
    const yaw = TWIST * Math.max(yawFor(wrist), BACKWARD);
    const lean = this.leanFor(wrist, yaw);
    const chest = this.bendBack(lean, yaw);

    // Le coude de la main qui joue pend, un peu écarté. Celui de l'autre aussi, et s'écarte
    // quand le dos se penche : l'épaule descend, et il passerait à travers la table.
    const arm = this.right.reach(chest, shrugFor(lean), wrist, turn, new Vector3(0.5, -1, -0.1));
    const otherTurn = handTurn(OTHER_GRIP, 1, -1);
    const otherPinch = this.left.close(1, 0.3, 0.008).applyQuaternion(otherTurn);
    const otherWrist = OTHER_GRIP.clone().sub(otherPinch);
    this.left.reach(chest, 0, otherWrist, otherTurn, new Vector3(-0.8, MathUtils.lerp(-1, 0.4, lean / BACK.most), -0.1));

    this.turnHead(chest, gaze);
    return { arm, lean, grip: arm.end.clone().add(pinch) };
  }

  /** Penche et tourne le dos, un peu à chaque os, et rend le repère de la poitrine. */
  private bendBack(lean: number, yaw: number): Frame {
    let frame = this.hips;
    let share = 0;
    this.spine.forEach(({ bone, rest }, index) => {
      share += SHARES[index] ?? 0;
      const bent = around(Y, share * yaw).multiply(
        around(X, -MathUtils.degToRad(share * lean)),
      );
      frame = turnBone(bone, frame, bent.multiply(rest));
    });
    return frame;
  }

  /** Le dos se penche juste assez pour que le bras y arrive sans se tendre. */
  private leanFor(wrist: Vector3, yaw: number): number {
    const [upper, fore] = this.arm;
    const far = (lean: number) => {
      const { shoulder } = this.right.shrug(this.bendBack(lean, yaw), wrist, shrugFor(lean));
      return shoulder.distanceTo(wrist) > COMFORT * (upper + fore);
    };
    let [least, most]: [number, number] = [BACK.least, BACK.most];
    // Vingt moitiés : au millième de degré près.
    for (let half = 0; half < 20; half += 1) {
      const middle = (least + most) / 2;
      if (far(middle)) least = middle;
      else most = middle;
    }
    // Un passage arrondi d'une règle à l'autre : le dos ne part pas d'un coup sec.
    const soft = 4;
    return BACK.easy + soft * Math.log1p(Math.exp((least - BACK.easy) / soft));
  }

  private turnHead(chest: Frame, gaze: Vector3): void {
    // Le cou se redresse à moitié : on ne lit pas l'échiquier le menton dans la poitrine.
    const carried = chest.turn.clone().multiply(this.neckLocal);
    const neck = turnBone(this.neck, chest, carried.slerp(this.neckRest, 0.45));
    const { at } = frameOf(this.head, neck);
    const ahead = new Vector3(0, 0, 1).applyQuaternion(chest.turn);
    // La tête fait les trois quarts du chemin ; les yeux feraient le reste.
    const look = gaze.clone().sub(at).normalize().lerp(ahead, 0.25);
    turnBone(this.head, neck, facing(look).multiply(around(Y, Math.PI)));
  }

  /** Le bassin est descendu sur la chaise : le genou se plie pour laisser le pied au sol. */
  private bendLeg(thigh: Object3D, shin: Object3D, foot: Object3D): void {
    const lengths = [shin.position.length(), foot.position.length()] as const;
    const [root, knee, ankle] = [thigh, shin, foot].map((bone) => this.frameOf(bone));
    if (!root || !knee || !ankle) return;
    const ground = ankle.at.clone().setY(ankle.at.y - SEAT.y);
    const pole = knee.at.clone().sub(root.at.clone().lerp(ankle.at, 0.5));
    const limb = bendLimb(root.at, ground, lengths, pole);
    const swing = (from: Vector3, to: Vector3, a: Vector3, b: Vector3) =>
      new Quaternion().setFromUnitVectors(
        to.clone().sub(from).normalize(),
        b.clone().sub(a).normalize(),
      );
    const upper = turnBone(
      thigh,
      this.hips,
      swing(root.at, knee.at, limb.root, limb.joint).multiply(root.turn),
    );
    const lower = turnBone(
      shin,
      upper,
      swing(knee.at, ankle.at, limb.joint, limb.end).multiply(knee.turn),
    );
    turnBone(foot, lower, ankle.turn);
  }

  /** Le repère d'un os, de proche en proche depuis le joueur. */
  private frameOf(bone: Object3D): Frame {
    if (bone === this || !bone.parent) return { at: new Vector3(), turn: new Quaternion() };
    return frameOf(bone, this.frameOf(bone.parent));
  }
}

/** De combien l'épaule s'avance quand le dos se penche ainsi, en radians. */
function shrugFor(lean: number): number {
  return SHRUG * MathUtils.smoothstep(lean, 0, BACK.most);
}

/** Vrai d'une maille que mène un squelette. */
export function isSkinned(part: Object3D): part is SkinnedMesh {
  return part instanceof SkinnedMesh;
}

/** Les couleurs de la scène, et une ombre. */
function dress(mesh: SkinnedMesh): void {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // three.js garderait la place de la première posture pour décider si le corps se voit.
  mesh.frustumCulled = false;
  if (mesh.material instanceof MeshStandardMaterial) {
    mesh.material.color.set(COLORS[mesh.material.name] ?? 0xffffff);
    mesh.material.roughness = 0.6;
  }
}

/** Le squelette s'arrête à la dernière articulation des doigts : leur bout se lit sur la maille. */
function addFingertips(body: Object3D): void {
  const reach = new Map<Object3D, number>();
  body.traverse((part) => {
    if (!isSkinned(part)) return;
    const { position, skinIndex, skinWeight } = part.geometry.attributes;
    if (!position || !skinIndex || !skinWeight) return;
    const at = new Vector3();
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      for (let slot = 0; slot < 4; slot += 1) {
        if (skinWeight.getComponent(vertex, slot) < 0.5) continue;
        const index = skinIndex.getComponent(vertex, slot);
        const bone = part.skeleton.bones[index];
        const inverse = part.skeleton.boneInverses[index];
        if (!bone || !inverse) continue;
        const { y } = at.fromBufferAttribute(position, vertex).applyMatrix4(inverse);
        reach.set(bone, Math.max(reach.get(bone) ?? 0, y));
      }
    }
  });
  for (const [bone, length] of reach) {
    if (!/^DEF-(f_\w+|thumb)03[LR]$/.test(bone.name)) continue;
    const tip = new Object3D();
    tip.name = `${bone.name}-tip`;
    // La pulpe, un peu avant le bout : c'est elle qui touche la pièce.
    tip.position.y = length - PULP / 2;
    bone.add(tip);
  }
}

/** Lit le modèle embarqué dans la page : rien ne vient du réseau. */
export async function loadRiggedPlayer(): Promise<RiggedPlayer> {
  const bytes = Uint8Array.from(atob(model.slice(model.indexOf(',') + 1)), (letter) =>
    letter.charCodeAt(0),
  );
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer, '');
  return new RiggedPlayer(scene);
}
