import {
  BoxGeometry,
  CapsuleGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { type Limb, bendLimb, boneGeometry, facing, layBone } from './limb';

/** Ce que fait le corps à un instant : tout le reste s'en déduit. */
export interface Posture {
  /** Le point que pincent les doigts, dans le repère du joueur. */
  grip: Vector3;
  /** 0 quand la main plonge sur une pièce, 1 quand elle repose à plat sur la table. */
  flat: number;
  /** 0 quand les doigts tiennent, 1 quand ils sont écartés. */
  open: number;
  /** Le rayon de ce que tiennent les doigts, en mètres. */
  held: number;
  /** Ce que regarde la tête. */
  gaze: Vector3;
}

/** Un joueur d'environ 1,75 m, assis face aux z négatifs ; longueurs en mètres. */
export const BODY = {
  hip: new Vector3(0, 0.55, 0.69),
  /** Des hanches au milieu du dos, puis de là à la ligne des épaules. */
  spine: [0.23, 0.28],
  shoulder: 0.18,
  arm: [0.3, 0.265],
  neck: 0.09,
  head: 0.105,
} as const;

/** De combien le dos se penche, en degrés : à l'aise, au plus droit, et au plus loin. */
export const LEAN = { easy: 9, least: -10, most: 52 } as const;

// Un bras qui va chercher ne se tend pas tout à fait : passé cette part, le dos se penche.
const COMFORT = 0.94;
// Le point que pincent les doigts, vu du poignet : la paume regarde le bas.
const PINCH = new Vector3(-0.012, -0.058, -0.112);
// De combien la main plonge, en radians : sur une pièce, et posée à plat.
const DIVE = { grab: 0.72, flat: 0.08 };
// Où se pose l'autre main, et le point qu'elle regarde.
const OTHER_GRIP = new Vector3(-0.31, 0.757, 0.35);

const FINGERS = [
  { knuckle: [-0.03, 0, -0.084], tip: [-0.006, 0, -1], bones: [0.05, 0.043], radius: 0.0088 },
  { knuckle: [-0.01, 0.001, -0.088], tip: [0.013, 0.001, -1], bones: [0.053, 0.045], radius: 0.0088 },
  { knuckle: [0.011, 0, -0.085], tip: [0.032, 0.008, -0.7], bones: [0.05, 0.042], radius: 0.0082 },
  { knuckle: [0.03, -0.002, -0.076], tip: [0.05, 0.016, -0.2], bones: [0.04, 0.034], radius: 0.0074 },
  { knuckle: [-0.036, -0.012, -0.022], tip: [-0.008, 0, 1], bones: [0.052, 0.044], radius: 0.0098 },
] as const;
const THUMB = 4;

const SKIN = new MeshStandardMaterial({ color: 0xd6a57c, roughness: 0.6 });
const SWEATER = new MeshStandardMaterial({ color: 0x3f6b73, roughness: 0.85 });
const TROUSERS = new MeshStandardMaterial({ color: 0x343a46, roughness: 0.9 });
const SHOES = new MeshStandardMaterial({ color: 0x2a211c, roughness: 0.6 });
const HAIR = new MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.8 });
const EYES = new MeshStandardMaterial({ color: 0x1b1613, roughness: 0.3 });

function vector([x, y, z]: readonly [number, number, number]): Vector3 {
  return new Vector3(x, y, z);
}

/** Une main droite et son bras ; la gauche en est le reflet. */
class Arm extends Group {
  readonly hand = new Group();
  private readonly upper: Mesh;
  private readonly fore: Mesh;
  private readonly fingers: [Mesh, Mesh][];

  constructor(private readonly side: 1 | -1) {
    super();
    const [upper, fore] = BODY.arm;
    this.upper = new Mesh(boneGeometry(upper, 0.05, 0.039), SWEATER);
    this.fore = new Mesh(boneGeometry(fore - 0.01, 0.039, 0.0275), SWEATER);
    this.add(this.upper, this.fore, this.hand);
    const palm = new Mesh(new CapsuleGeometry(0.0145, 0.052, 6, 16).rotateZ(Math.PI / 2), SKIN);
    palm.scale.set(1, 1, 2.9);
    palm.position.set(0, 0, -0.045);
    const wrist = new Mesh(boneGeometry(0.032, 0.0195, 0.0125).rotateX(-Math.PI / 2), SKIN);
    wrist.scale.set(1.3, 0.8, 1);
    this.hand.add(palm, wrist);
    // Un reflet garde les os à leur longueur, et les faces à l'endroit pour three.js.
    this.hand.scale.x = side;
    this.fingers = FINGERS.map(({ bones: [first, second], radius }) => {
      const pair: [Mesh, Mesh] = [
        new Mesh(boneGeometry(first, radius, radius * 0.93), SKIN),
        new Mesh(boneGeometry(second, radius * 0.93, radius * 0.8), SKIN),
      ];
      this.hand.add(...pair);
      return pair;
    });
  }

  /** Où est le poignet quand les doigts pincent ce point. */
  wristFor(grip: Vector3, turn: Quaternion): Vector3 {
    return grip.clone().sub(this.pinch.applyQuaternion(turn));
  }

  /** Où pincent les doigts, une fois la main posée. */
  gripAt(wrist: Vector3, turn: Quaternion): Vector3 {
    return wrist.clone().add(this.pinch.applyQuaternion(turn));
  }

  pose(limb: Limb, turn: Quaternion, open: number, held: number): void {
    layBone(this.upper, limb.root, limb.joint);
    layBone(this.fore, limb.joint, limb.end);
    this.hand.position.copy(limb.end);
    this.hand.quaternion.copy(turn);
    this.fingers.forEach((bones, index) => {
      const finger = FINGERS[index];
      if (!finger) return;
      const root = vector(finger.knuckle);
      const [x, y, around] = finger.tip;
      const gap = held + finger.radius * 0.75 + 0.014 * open;
      const tip = PINCH.clone().add(new Vector3(x, y + 0.004 * open, around * gap));
      const pole = index === THUMB ? new Vector3(-1, -0.4, 0.5) : new Vector3(0, 0.8, -1);
      const bent = bendLimb(root, tip, finger.bones, pole);
      layBone(bones[0], bent.root, bent.joint);
      layBone(bones[1], bent.joint, bent.end);
    });
  }

  private get pinch(): Vector3 {
    return new Vector3(this.side * PINCH.x, PINCH.y, PINCH.z);
  }
}

/** Ce que le corps a fait pour une posture : ce qu'un test mesure. */
export interface Pose {
  arm: Limb;
  /** De combien le dos s'est penché, en degrés. */
  lean: number;
  /** Où pincent vraiment les doigts : plus près que demandé, si c'était trop loin. */
  grip: Vector3;
}

/**
 * Un joueur assis, fait de formes simples. Il ne garde rien d'un instant à l'autre : la
 * même posture donne la même image.
 */
export class Mannequin extends Group {
  private readonly right = new Arm(1);
  private readonly left = new Arm(-1);
  private readonly belly: Mesh;
  private readonly chest = new Group();
  private readonly neck: Mesh;
  private readonly head = new Group();

  constructor() {
    super();
    this.name = 'mannequin';
    const [low, high] = BODY.spine;

    this.belly = new Mesh(boneGeometry(low, 0.135, 0.116), SWEATER);
    this.belly.scale.z = 0.76;
    const ribs = new Mesh(boneGeometry(high - 0.09, 0.136, 0.142), SWEATER);
    ribs.scale.z = 0.76;
    const shoulders = new Mesh(boneGeometry(2 * BODY.shoulder - 0.03, 0.058, 0.058), SWEATER);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.set(BODY.shoulder - 0.015, high - 0.005, 0);
    this.chest.add(ribs, shoulders);

    this.neck = new Mesh(boneGeometry(BODY.neck, 0.05, 0.045), SKIN);
    this.addHead();
    this.add(this.belly, this.chest, this.neck, this.head, this.left, this.right);
    this.addLegs();
    this.traverse((object) => {
      object.castShadow = true;
      object.receiveShadow = true;
    });
  }

  /** Prend cette posture : le dos se penche juste assez, et le bras fait le reste. */
  pose({ grip, flat, open, held, gaze }: Posture): Pose {
    const turn = handTurn(grip, flat, 1);
    const wrist = this.right.wristFor(grip, turn);
    const lean = leanFor(wrist);
    const yaw = yawFor(wrist);
    const [low, high] = BODY.spine;
    const lower = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -radians(0.75 * lean));
    const upper = chestTurn(lean, yaw);
    const waist = BODY.hip.clone().add(new Vector3(0, low, 0).applyQuaternion(lower));

    this.belly.position.copy(BODY.hip);
    this.belly.quaternion.copy(lower);
    this.chest.position.copy(waist);
    this.chest.quaternion.copy(upper);

    const top = new Vector3(0, high, 0).applyQuaternion(upper).add(waist);
    const arm = this.poseArm(this.right, shoulderAt(lean, yaw, 1), wrist, turn, open, held);
    const otherTurn = handTurn(OTHER_GRIP, 1, -1);
    const otherWrist = this.left.wristFor(OTHER_GRIP, otherTurn);
    this.poseArm(this.left, shoulderAt(lean, yaw, -1), otherWrist, otherTurn, 0.3, 0.008);

    this.poseHead(top, upper, gaze);
    return { arm, lean, grip: this.right.gripAt(arm.end, turn) };
  }

  private poseArm(
    arm: Arm,
    shoulder: Vector3,
    wrist: Vector3,
    turn: Quaternion,
    open: number,
    held: number,
  ): Limb {
    // Le coude de la main qui joue pend, un peu écarté. L'autre main reste où elle est
    // quand l'épaule passe au-dessus d'elle : son coude part de côté, sans se retourner.
    const elbow = arm === this.right ? new Vector3(0.75, -0.8, 0.25) : new Vector3(-1, 0.1, 0.9);
    const limb = bendLimb(shoulder, wrist, BODY.arm, elbow);
    arm.pose(limb, turn, open, held);
    return limb;
  }

  private poseHead(top: Vector3, chest: Quaternion, gaze: Vector3): void {
    // Le cou se redresse à moitié : on ne lit pas l'échiquier le menton dans la poitrine.
    const along = new Vector3(0, 1, 0).applyQuaternion(chest).lerp(new Vector3(0, 1, 0.1), 0.45);
    const crown = top.clone().addScaledVector(along.normalize(), BODY.neck + 0.02);
    layBone(this.neck, top, crown);
    this.head.position.copy(crown);
    const eyes = crown.clone().addScaledVector(along, BODY.head);
    const ahead = new Vector3(0, 0, -1).applyQuaternion(chest);
    // La tête fait les trois quarts du chemin ; les yeux feraient le reste.
    const look = gaze.clone().sub(eyes).normalize().lerp(ahead, 0.25);
    this.head.quaternion.copy(facing(look));
  }

  private addHead(): void {
    const skull = new Mesh(new SphereGeometry(BODY.head, 32, 24), SKIN);
    skull.scale.set(0.8, 1.1, 0.94);
    skull.position.y = 0.075;
    // Une calotte rejetée en arrière : elle dégage le front et couvre la nuque.
    const hair = new Mesh(
      new SphereGeometry(BODY.head * 1.06, 32, 16, 0, 2 * Math.PI, 0, 0.52 * Math.PI),
      HAIR,
    );
    hair.scale.set(0.82, 1.08, 0.97);
    hair.rotation.x = 0.85;
    hair.position.set(0, 0.082, 0.004);
    const nose = new Mesh(boneGeometry(0.026, 0.012, 0.006), SKIN);
    nose.rotation.x = 0.3;
    nose.position.set(0, 0.048, -0.096);
    this.head.add(skull, hair, nose);
    for (const side of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.009, 12, 10), EYES);
      eye.position.set(side * 0.032, 0.08, -0.09);
      const brow = new Mesh(new CapsuleGeometry(0.0035, 0.022, 4, 8).rotateZ(Math.PI / 2), HAIR);
      brow.position.set(side * 0.033, 0.103, -0.09);
      brow.rotation.set(0, side * -0.35, side * -0.2);
      const ear = new Mesh(new SphereGeometry(0.02, 14, 10), SKIN);
      ear.scale.set(0.45, 1, 0.7);
      ear.position.set(side * 0.085, 0.068, 0.004);
      this.head.add(eye, brow, ear);
    }
  }

  private addLegs(): void {
    const pelvis = new Mesh(new CapsuleGeometry(0.115, 0.1, 8, 20).rotateZ(Math.PI / 2), TROUSERS);
    pelvis.position.copy(BODY.hip).add(new Vector3(0, -0.015, 0.01));
    this.add(pelvis);
    for (const side of [-1, 1]) {
      const hip = new Vector3(side * 0.085, 0.535, 0.67);
      const knee = new Vector3(side * 0.14, 0.525, 0.25);
      const ankle = new Vector3(side * 0.15, 0.09, 0.29);
      const thigh = new Mesh(boneGeometry(hip.distanceTo(knee), 0.085, 0.06), TROUSERS);
      const shin = new Mesh(boneGeometry(knee.distanceTo(ankle), 0.058, 0.043), TROUSERS);
      layBone(thigh, hip, knee);
      layBone(shin, knee, ankle);
      const shoe = new Mesh(new BoxGeometry(0.085, 0.06, 0.24), SHOES);
      shoe.position.set(ankle.x, 0.031, ankle.z - 0.06);
      this.add(thigh, shin, shoe);
    }
  }
}

function radians(degrees: number): number {
  return MathUtils.degToRad(degrees);
}

/** Le haut du dos se penche plus que le bas, et tourne vers ce que la main cherche. */
function chestTurn(lean: number, yaw: number): Quaternion {
  return new Quaternion()
    .setFromAxisAngle(new Vector3(0, 1, 0), yaw)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -radians(1.2 * lean)));
}

/** Où est une épaule quand le dos se penche et tourne ainsi. */
function shoulderAt(lean: number, yaw: number, side: 1 | -1): Vector3 {
  const [low, high] = BODY.spine;
  const lower = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -radians(0.75 * lean));
  return new Vector3(side * BODY.shoulder, high - 0.01, 0)
    .applyQuaternion(chestTurn(lean, yaw))
    .add(new Vector3(0, low, 0).applyQuaternion(lower))
    .add(BODY.hip);
}

/** La main vise ce qu'elle prend depuis l'épaule, et plonge plus ou moins. */
function handTurn(grip: Vector3, flat: number, side: 1 | -1): Quaternion {
  const dive = MathUtils.lerp(DIVE.grab, DIVE.flat, flat);
  const yaw = 0.6 * Math.atan2(side * BODY.shoulder - grip.x, 0.55 - grip.z);
  return new Quaternion()
    .setFromAxisAngle(new Vector3(0, 1, 0), yaw)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -dive));
}

function yawFor(wrist: Vector3): number {
  return MathUtils.clamp(0.5 * Math.atan2(0.1 - wrist.x, BODY.hip.z - wrist.z), -0.25, 0.55);
}

/** Le dos se penche juste assez pour que le bras y arrive sans se tendre. */
function leanFor(wrist: Vector3): number {
  const [upper, fore] = BODY.arm;
  const yaw = yawFor(wrist);
  const far = (lean: number) =>
    shoulderAt(lean, yaw, 1).distanceTo(wrist) > COMFORT * (upper + fore);
  let [least, most]: [number, number] = [LEAN.least, LEAN.most];
  // Vingt moitiés : au millième de degré près.
  for (let half = 0; half < 20; half += 1) {
    const middle = (least + most) / 2;
    if (far(middle)) least = middle;
    else most = middle;
  }
  // Un passage arrondi d'une règle à l'autre : le dos ne part pas d'un coup sec.
  const soft = 4;
  return LEAN.easy + soft * Math.log1p(Math.exp((least - LEAN.easy) / soft));
}
