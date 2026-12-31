import { MathUtils, Matrix4, type Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { type Limb, bendLimb } from './limb';
import { type Frame, around, frameOf, hingeOf, laid, placed, swing, turnBone } from './skeleton';
import { TABLE } from './table';

/** Un côté du corps, vu du joueur : `x` grandit vers sa droite. */
export type Side = 'right' | 'left';

/** Ce qu'on demande à une main ; tout est vu du joueur, assis face aux z négatifs. */
export interface HandPosture {
  /** Le point que pincent les doigts. */
  grip: Vector3;
  /** Comment la main est tournée : sans rotation, la paume est en bas et les doigts vont devant. */
  turn: Quaternion;
  /** La forme des doigts : 0 quand ils pincent, 1 quand la main est posée à plat. */
  flat: number;
  /** De combien les doigts se replient dans la paume : 1 pour un poing. */
  fist: number;
  /** 0 quand les doigts tiennent, 1 quand ils sont écartés. */
  open: number;
  /** Le rayon de ce que tiennent les doigts, en mètres. */
  held: number;
  /** De combien le coude se lève, en radians : 0 à l'horizontale, vers le dehors, -π/2 s'il pend. */
  elbow: number;
  /** De combien le coude part aussi vers l'arrière : 0 non, 1 autant que vers le dehors ou vers le bas. */
  behind: number;
  /** De combien la main suit le menton, de 0 à 1 : une tête posée dessus ne la traverse pas. */
  chin: number;
  /** De combien le dos reste penché au moins, en degrés, où que soit la main : 0 s'il ne fait que la suivre. */
  lean: number;
  /** De combien le buste se tourne de plus vers la gauche pour elle, en radians : pas du tout, sinon. */
  twist?: number;
}

/** Une part du bras, arrondie aux deux bouts : d'un point à un autre, et son épaisseur. */
interface Volume {
  from: Vector3;
  along: Vector3;
  length: number;
  thickness: number;
}

/** La place que prennent l'avant-bras et la main à un instant. */
export interface Cover {
  volumes: readonly Volume[];
  /** Une boule qui les contient : plus loin, un point n'y est pas. */
  center: Vector3;
  radius: number;
}

/** De combien un point y est enfoncé, si on les grossit de `margin`, en mètres. */
export function depthUnder({ volumes, center, radius }: Cover, { x, y, z }: Vector3, margin = 0): number {
  const far = radius + margin;
  if (Math.abs(x - center.x) > far || Math.abs(z - center.z) > far) return 0;
  let depth = 0;
  for (const { from, along, length, thickness } of volumes) {
    // Sans vecteurs : une main qui cherche son chemin passe ici des milliers de fois.
    const [dx, dy, dz] = [x - from.x, y - from.y, z - from.z];
    const share = MathUtils.clamp((dx * along.x + dy * along.y + dz * along.z) / length ** 2, 0, 1);
    const away = Math.hypot(dx - share * along.x, dy - share * along.y, dz - share * along.z);
    depth = Math.max(depth, thickness + margin - away);
  }
  return depth;
}

function volume(from: Vector3, to: Vector3, thickness: number): Volume {
  const along = to.clone().sub(from);
  return { from, along, length: along.length(), thickness };
}

/** Où est à peu près le poignet d'une main qui pince ainsi, sans fermer ses doigts. */
export function wristOf(side: Side, hand: HandPosture): Vector3 {
  const { x, y, z } = pinchOf(hand, aheadOf(side, hand)).at;
  return new Vector3(side === 'right' ? x : -x, y, z).applyQuaternion(hand.turn).negate().add(hand.grip);
}

type Pair = readonly [number, number];
type Triple = readonly [number, number, number];

// Le point que pincent les doigts, vu du poignet d'une main droite ; posée à plat ou fermée, un point
// entre le pouce et l'index, sous la main.
const PINCH = {
  grab: new Vector3(-0.028, -0.084, -0.132),
  flat: new Vector3(-0.03, -0.0386, -0.12),
  fist: new Vector3(-0.03, -0.042, -0.12),
} as const;
/**
 * Le pouce d'une main droite : d'où il part, vu du poignet, et jusqu'où va son bout sans qu'il se tende tout à fait, lus sur
 * le modèle, en mètres ; et où il va quand la main pince.
 */
const THUMB: { root: Vector3; reach: number; pinch: Pair } = {
  root: new Vector3(-0.0349, -0.024, -0.0351),
  reach: 0.0998,
  pinch: [-0.005, -1],
};
// Où va le bout de chaque doigt : replié sous la paume, `tucked`, ou posé quand la main est à plat,
// `laid`, vus du poignet ; et quand la main pince, à côté du point pincé, et devant ou derrière la
// pièce, `pinch`. Les deux derniers ne pincent pas : ils restent repliés. `hook` est le pli de la
// dernière phalange.
const FINGERS: readonly { name: string; tucked: Triple; laid: Triple; pinch?: Pair; hook: number }[] = [
  { name: 'f_index', tucked: [-0.03, -0.05, -0.1], laid: [-0.0341, -0.0441, -0.181], pinch: [-0.005, 1], hook: 0.3 },
  { name: 'f_middle', tucked: [-0.006, -0.052, -0.102], laid: [-0.0064, -0.0394, -0.1938], pinch: [0.016, 1], hook: 0.3 },
  { name: 'f_ring', tucked: [0.016, -0.05, -0.098], laid: [0.0219, -0.0407, -0.1788], hook: 0.5 },
  { name: 'f_pinky', tucked: [0.036, -0.046, -0.088], laid: [0.0488, -0.042, -0.1475], hook: 0.5 },
  { name: 'thumb', tucked: [-0.054, -0.045, -0.112], laid: [-0.074, -0.0444, -0.125], pinch: THUMB.pinch, hook: 0.15 },
];
// Le pli de la dernière phalange quand la main est posée ; celui du pouce, quand elle se ferme.
const HOOKS = { laid: 0.3, thumbInFist: 0.9 };
// Vers où se plient les doigts. Un pouce posé se cambre surtout vers le dehors : sa pulpe regarde les doigts, comme dans la
// pose du modèle, et non la table comme la leur ; il passait sinon pour un doigt de plus.
const POLES = { finger: new Vector3(0, 0.8, -1), thumb: new Vector3(-1, -0.4, 0.5), laidThumb: new Vector3(-1, 0.5, 0.3) };
// L'épaisseur du coude, en mètres : de combien il reste au-dessus de la table.
const ELBOW = 0.06;
/** La moitié de l'épaisseur de la pulpe des doigts, en mètres. */
export const PULP = 0.004;

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

// De quoi calculer sans rien créer : une main qui cherche son chemin passe ici des milliers de fois.
const turning = new Quaternion();
const [along, axis, toward] = [new Vector3(), new Vector3(), new Vector3()];

type Finger = readonly [Object3D, Object3D, Object3D, Object3D];

/** L'horizontale vers l'avant, vue d'une main droite : le pouce et l'index s'y font face, si fort que plonge la main. */
function aheadOf(side: Side, { turn }: HandPosture): Vector3 {
  const ahead = new Vector3(0, 0, -1).applyQuaternion(turn).setY(0).normalize();
  ahead.applyQuaternion(turn.clone().invert());
  return side === 'right' ? ahead : ahead.setX(-ahead.x);
}

/** Où pincent les doigts, vu du poignet d'une main droite, et où va le bout de chacun : à côté, et devant ou derrière. */
function pinchOf({ turn, open, held }: HandPosture, ahead: Vector3): { at: Vector3; tipOf: (pinch: Pair) => Vector3 } {
  // Une main plus plate, ou plus raide, présente un doigt par sa phalange : il s'écarte d'autant.
  const dive = Math.asin(-new Vector3(0, 0, -1).applyQuaternion(turn).y);
  const aside = ([beside, before]: Pair) => {
    const gap = held + PULP + 0.009 * open + Math.max(0, before > 0 ? 0.008 * (0.7 - dive) : 0.0095 * (dive - 0.8));
    return new Vector3(beside, 0.004 * open, 0).addScaledVector(ahead, before * gap);
  };
  const at = PINCH.grab.clone();
  // Le pouce est le plus court : le point pincé s'en rapproche de ce qui lui manque, et les autres doigts se plient d'autant.
  const thumb = aside(THUMB.pinch).add(at).sub(THUMB.root);
  at.addScaledVector(thumb, Math.min(0, THUMB.reach / thumb.length() - 1));
  return { at, tipOf: (pinch) => aside(pinch).add(at) };
}

/** Un bras du squelette et sa main ; `sign` vaut 1 à droite, -1 à gauche. */
export class Arm {
  readonly lengths: readonly [number, number];
  /** La place que prennent l'avant-bras et la main dans la dernière posture. */
  cover: Cover = { volumes: [], center: new Vector3(), radius: 0 };
  private readonly sign: 1 | -1;
  private readonly collar: Object3D;
  private readonly collarRest: Quaternion;
  private readonly upper: Object3D;
  private readonly fore: Object3D;
  private readonly hand: Object3D;
  private readonly fingers: Finger[];
  /** La peau de l'avant-bras et de la main : pour chaque os, quelques points et la boule qui les contient, vus de lui. */
  private readonly skin: { bone: Object3D; points: Vector3[]; ball: Sphere }[];
  /** Où sont les os de la main, vus d'elle, depuis la dernière fois que ses doigts ont bougé. */
  private readonly palm = new Map<Object3D, Frame>();
  /** Où sont les os du bras dans la dernière posture. */
  private readonly frames = new Map<Object3D, Frame>();
  /** La main du squelette, dans une main qui a la paume en bas et les doigts vers l'avant. */
  private readonly grasp: Quaternion;

  constructor(
    bone: (name: string) => Object3D,
    side: Side,
    /** Comment le bras est tourné dans l'épaule quand la maille n'est pas déformée. */
    private readonly upperBound: Quaternion,
    skin: ReadonlyMap<Object3D, Vector3[]>,
  ) {
    const mark = side === 'right' ? 'R' : 'L';
    this.sign = side === 'right' ? 1 : -1;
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
        new Vector3(0, this.sign, 0),
        new Vector3(0, 0, -1),
        new Vector3(-this.sign, 0, 0),
      ),
    );
    // Les doigts d'abord : ce sont eux qui touchent, et qui cherche un chemin s'arrête au premier point.
    const bones = [...this.fingers.flatMap(([one, two, three]) => [three, two, one]), this.hand, this.fore];
    this.skin = bones.map((part) => {
      const points = skin.get(part) ?? [];
      return { bone: part, points, ball: new Sphere().setFromPoints(points) };
    });
  }

  /**
   * Montre des points de la peau de l'avant-bras et de la main, vus du joueur, tant que `seen` ne rend pas
   * vrai. `near` dit, d'une boule qui contient la peau d'un os, s'il faut la regarder ; `fore`, si c'est l'avant-bras, qui
   * passe en dernier.
   */
  feel(seen: (at: Vector3) => unknown, near: (center: Vector3, radius: number, fore: boolean) => boolean = () => true): void {
    const hand = this.frames.get(this.hand);
    if (!hand) return;
    // Les doigts se connaissent dans la main posée à plat : ce qui la tourne les tourne.
    const turn = hand.turn.clone().multiply(this.grasp.clone().invert());
    const at = new Vector3();
    for (const { bone, points, ball } of this.skin) {
      const inPalm = this.palm.get(bone);
      const frame = this.frames.get(bone) ?? (inPalm && placed(inPalm, { at: hand.at, turn }));
      if (!frame || !near(at.copy(ball.center).applyQuaternion(frame.turn).add(frame.at), ball.radius, bone === this.fore)) continue;
      for (const point of points) {
        if (seen(at.copy(point).applyQuaternion(frame.turn).add(frame.at)) === true) return;
      }
    }
  }

  /** Ferme les doigts sur le point qu'ils pincent. */
  close(hand: HandPosture): void {
    const { flat, fist } = hand;
    const { tipOf } = pinchOf(hand, aheadOf(this.sign > 0 ? 'right' : 'left', hand));
    const palm: Frame = { at: new Vector3(), turn: this.grasp };
    FINGERS.forEach(({ name, tucked, laid: down, pinch, hook }, index) => {
      const bones = this.fingers[index];
      if (!bones) throw new Error(`doigt absent : ${name}`);
      const target = new Vector3(...tucked);
      if (pinch) target.lerp(tipOf(pinch), 1 - fist);
      const rest = flat * (1 - fist);
      target.lerp(new Vector3(...down), rest);
      const pole = name === 'thumb' ? POLES.thumb.clone().lerp(POLES.laidThumb, rest) : POLES.finger.clone();
      target.x *= this.sign;
      pole.x *= this.sign;
      const bent = name === 'thumb' ? MathUtils.lerp(hook, HOOKS.thumbInFist, fist) : MathUtils.lerp(hook, HOOKS.laid, rest);
      curl(bones, palm, target, bent, pole, this.palm);
    });
  }

  /** Le point que pinceraient les doigts, vu d'une main à la paume en bas, sans les fermer. */
  pinched(hand: HandPosture): Vector3 {
    const { flat, fist, open } = hand;
    const { at } = pinchOf(hand, aheadOf(this.sign > 0 ? 'right' : 'left', hand));
    // Le milieu entre le bout du pouce et celui de l'index.
    at.add(new Vector3(-0.005, 0.004 * open, 0)).lerp(PINCH.fist, fist).lerp(PINCH.flat, flat * (1 - fist));
    at.x *= this.sign;
    return at;
  }

  /**
   * Avance l'épaule de tant de radians vers ce que cherche le poignet, la hausse de `up`, et rend
   * où elle est.
   */
  shrug(chest: Frame, wrist: Vector3, forward: number, up = 0): { collar: Frame; shoulder: Vector3 } {
    const ahead = new Vector3(0, 0, 1).applyQuaternion(chest.turn);
    const turn = around(ahead, -this.sign * up).multiply(chest.turn).multiply(this.collarRest);
    const { at } = turnBone(this.collar, chest, turn);
    const along = this.upper.position.clone().applyQuaternion(turn);
    const axis = along.cross(wrist.clone().sub(at)).normalize();
    const collar = turnBone(this.collar, chest, around(axis, forward).multiply(turn));
    return { collar, shoulder: frameOf(this.upper, collar).at };
  }

  /** Où `shrug` mettrait l'épaule, poitrine au repos, sans rien bouger : le dos cherche ainsi de combien se pencher. */
  shoulderFor(chest: Frame, wrist: Vector3, forward: number, shoulder = new Vector3()): Vector3 {
    turning.copy(chest.turn).multiply(this.collarRest);
    const at = shoulder.copy(this.collar.position).applyQuaternion(chest.turn).add(chest.at);
    along.copy(this.upper.position).applyQuaternion(turning);
    // La même épaule, tournée autour du même axe : `along` y va tout seul.
    axis.copy(along).cross(toward.copy(wrist).sub(at)).normalize();
    return at.add(along.applyAxisAngle(axis, forward));
  }

  /** De combien le poignet se casse dans la dernière posture, en radians : l'angle de la main avec l'avant-bras. */
  get strain(): number {
    const [fore, hand] = [this.frames.get(this.fore), this.frames.get(this.hand)];
    if (!fore || !hand) return 0;
    return along.copy(Y).applyQuaternion(fore.turn).angleTo(axis.copy(Y).applyQuaternion(hand.turn));
  }

  /**
   * De combien se casserait le poignet, en radians, pour chacune de ces hauteurs du coude, la main tournée comme dans cette
   * posture : le même angle que `strain`, sans rien bouger.
   */
  strainsFor(chest: Frame, forward: number, wrist: Vector3, hand: HandPosture, elbows: readonly number[]): number[] {
    const shoulder = this.shoulderFor(chest, wrist, forward);
    const pointed = Y.clone().applyQuaternion(hand.turn.clone().multiply(this.grasp));
    return elbows.map((elbow) => {
      const { joint, end } = this.bend(shoulder, wrist, { ...hand, elbow });
      return end.clone().sub(joint).angleTo(pointed);
    });
  }

  /** Plie le bras, le coude levé d'autant, ou d'un peu plus s'il passerait à travers la table. */
  private bend(shoulder: Vector3, wrist: Vector3, { elbow, behind }: HandPosture): Limb {
    const lifted = (angle: number) => {
      const pole = new Vector3(this.sign * Math.cos(angle), Math.sin(angle), behind - 0.1);
      return bendLimb(shoulder, wrist, this.lengths, pole);
    };
    const limb = lifted(elbow);
    if (clears(limb.joint)) return limb;
    let [low, high] = [elbow, elbow + 0.75 * Math.PI];
    for (let half = 0; half < 10; half += 1) {
      const middle = (low + high) / 2;
      if (clears(lifted(middle).joint)) high = middle;
      else low = middle;
    }
    return lifted(high);
  }

  /** Amène le poignet à `wrist`, la main et le coude tournés comme dans cette posture. */
  reach(chest: Frame, forward: number, wrist: Vector3, hand: HandPosture, up = 0): void {
    const { collar, shoulder } = this.shrug(chest, wrist, forward, up);
    const limb = this.bend(shoulder, wrist, hand);
    // Ni le bras ni l'avant-bras ne se tordent à l'épaule : le squelette n'a pas d'os pour
    // répartir une torsion, et la maille s'y pincerait. Le coude est une boule, il plie en tout sens.
    const upperRest = collar.turn.clone().multiply(this.upperBound);
    const upper = turnBone(this.upper, collar, swing(upperRest, limb.joint.clone().sub(limb.root)));
    const straight = swing(upper.turn, limb.end.clone().sub(limb.joint));
    const held = hand.turn.clone().multiply(this.grasp);
    // L'avant-bras prend une part de la torsion de la main : le poignet ne se tord pas seul.
    const { y, w } = straight.clone().invert().multiply(held);
    const twist = MathUtils.euclideanModulo(2 * Math.atan2(y, w) + Math.PI, 2 * Math.PI) - Math.PI;
    const fore = turnBone(this.fore, upper, straight.multiply(around(Y, 0.6 * twist)));
    const end = turnBone(this.hand, fore, held);
    this.frames.set(this.fore, fore).set(this.hand, end);
    const tips = new Vector3(0, -0.02, -0.17).applyQuaternion(hand.turn).add(end.at);
    this.cover = {
      volumes: [volume(fore.at, end.at, 0.055), volume(end.at, tips, 0.04)],
      center: end.at,
      radius: Math.max(fore.at.distanceTo(end.at), tips.distanceTo(end.at)) + 0.055,
    };
  }
}

/** Vrai d'un coude assez haut pour la table ; dehors, le bord s'efface peu à peu, sans à-coup. */
function clears({ x, y, z }: Vector3): boolean {
  const outside = Math.max(0, Math.abs(x) - TABLE.width / 2, Math.abs(z) - TABLE.depth / 2);
  return y >= TABLE.height + ELBOW - 2.5 * outside;
}

/** Plie un doigt de trois os jusqu'à `target`, et note où sont ses os. */
function curl(
  [first, middle, last, end]: Finger,
  parent: Frame,
  target: Vector3,
  hook: number,
  pole: Vector3,
  frames: Map<Object3D, Frame>,
): void {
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
  frames.set(first, one).set(middle, two).set(last, three);
}
