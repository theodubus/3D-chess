// Les mains du modèle, à la mesure d'une vraie : le pouce s'élargit, puis chaque doigt prend sa longueur et sa place. La
// peau suit ses os. Le volume de la paume se fait après, dans `palm.ts`.
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { found } from './glb.ts';
import { MARKS, Rig, type Vertex } from './rig.ts';

type Triple = readonly [number, number, number];
/** Une mesure le long d'un os ou d'une main : à tant de millimètres de son départ, cette valeur. */
type Profile = readonly (readonly [at: number, value: number])[];

// Les pouces du modèle ont la largeur du majeur, et se prennent pour un doigt de plus ; un vrai pouce est plus large d'un quart
// environ que l'index à sa dernière articulation. Leurs deux phalanges grossissent donc, sans s'allonger, et seulement des
// côtés que rien n'approche : `back`, vers le dos de la main, et `nail`, vers l'ongle, qui s'aplatit au bout. Vers la paume et
// vers la pulpe, une main qui prend une pièce frôle ses voisines : un millimètre de plus lui faisait casser le poignet.
//
// Leurs deux anneaux bruns, eux, étaient à douze et huit millimètres au-delà de là où le pouce se plie. `slide` les recule
// d'autant, en millimètres, avec le bord des coques claires qui les entourent (ADR-0032).
const SAME: Profile = [[0, 1]];
const THUMB: Record<string, Record<'back' | 'nail' | 'slide', Profile>> = {
  'thumb.01': {
    back: SAME,
    nail: SAME,
    slide: [[0, 0], [44, -12.3]],
  },
  'thumb.02': {
    back: [[0, 1.3], [45, 1.5]],
    nail: [[0, 1.3], [20, 1.4], [45, 1.5]],
    slide: [[23, -12.3], [38, -8]],
  },
  'thumb.03': {
    back: [[0, 1.5], [14, 1.44], [26, 1.42], [33, 1.2], [40, 1]],
    nail: [[0, 1.5], [15, 1.35], [28, 1.1], [40, 0.8]],
    slide: [[18, -8], [33, 0]],
  },
};

/** Ce que vaut ce profil à cet endroit ; au-delà de ses bouts, il ne change plus. */
export function valueAt(profile: Profile, at: number): number {
  const next = profile.findIndex(([end]) => at <= end);
  const [to, from] = [profile.at(next), profile[next - 1]];
  if (!to) return 1;
  return from ? MathUtils.mapLinear(at, from[0], to[0], from[1], to[1]) : to[1];
}

/** Ce que devient un point que mène un os, et de combien la peau s'y élargit et s'y étire, vue de lui. */
interface Moved {
  at: Vector3;
  times?: Vector3;
}

/** Déplace la peau : chaque os de `movers` mène ses sommets à la mesure de son poids, les autres ne changent rien. */
function carried({ at, normal, shares }: Vertex, rig: Rig, movers: ReadonlyMap<number, (at: Vector3) => Moved>): Vertex {
  const [moved, turned] = [at.clone(), normal.clone()];
  for (const [bone, share] of shares) {
    const [mover, inward, outward] = [movers.get(bone), rig.inward[bone], rig.outward[bone]];
    if (!mover || !inward || !outward) continue;
    const { at: to, times } = mover(at);
    moved.addScaledVector(to.sub(at), share);
    // Une surface qu'on élargit ou qu'on étire se redresse d'autant : sa normale se divise.
    if (times) turned.addScaledVector(normal.clone().transformDirection(inward).divide(times).transformDirection(outward).sub(normal), share);
  }
  return { at: moved, normal: turned.normalize(), shares };
}

/** La peau, une fois les pouces élargis et leurs anneaux reculés sur leurs articulations ; leurs os ne bougent pas. */
export function widened(rig: Rig): (vertex: Vertex) => Vertex {
  const movers = new Map(
    MARKS.flatMap((mark) =>
      Object.entries(THUMB).map(([bone, { back, nail, slide }]) => {
        const rank = rig.rank(`${bone}.${mark}`);
        const [inward, outward] = [rig.inwardOf(`${bone}.${mark}`), rig.outwardOf(`${bone}.${mark}`)];
        const mover = (at: Vector3): Moved => {
          const seen = at.clone().applyMatrix4(inward);
          const along = 1000 * seen.y;
          // D'une main à l'autre, le côté du dos de la main change de bout sur l'axe des x.
          const behind = (mark === 'R' ? -1 : 1) * seen.x > 0;
          const times = new Vector3(behind ? valueAt(back, along) : 1, 1, seen.z < 0 ? valueAt(nail, along) : 1);
          seen.multiply(times).setY((along + valueAt(slide, along)) / 1000);
          times.y = 1 + valueAt(slide, along + 0.5) - valueAt(slide, along - 0.5);
          return { at: seen.applyMatrix4(outward), times };
        };
        return [rank, mover] as const;
      }),
    ),
  );
  return (vertex) => carried(vertex, rig, movers);
}

/**
 * Ce que devient chaque doigt : de combien sa base se déplace, en millimètres, vers le dos de la main, vers l'avant et vers le
 * pouce ; de combien se multiplie la longueur de ses trois os ; et jusqu'où va la peau du dernier, en millimètres.
 *
 * Le modèle donnait aux quatre doigts presque la même longueur, les alignait au bord d'une paume droite, et avait un pouce
 * plus long que le petit doigt, né trop près du poignet. Ces nombres viennent de trois mains libres mesurées d'une
 * articulation à l'autre (ADR-0033).
 */
const FINGERS: Record<string, { base: Triple; lengths: Triple; tip: number }> = {
  thumb: { base: [-3, 10, 4], lengths: [1.08, 0.75, 0.75], tip: 39.2 },
  f_index: { base: [-4, -2, 1], lengths: [0.93, 0.93, 0.93], tip: 31.9 },
  f_middle: { base: [1, 1, 0], lengths: [1, 1, 1], tip: 32.6 },
  f_ring: { base: [-1, -5, -2], lengths: [0.98, 0.98, 0.98], tip: 33.1 },
  f_pinky: { base: [-5, -8, -3], lengths: [0.84, 0.84, 0.84], tip: 29.4 },
};
// Du petit doigt à l'index : l'ordre où on les rencontre en allant vers le pouce.
const ACROSS = ['f_pinky', 'f_ring', 'f_middle', 'f_index'] as const;
// Les deux bouts d'un os gardent leur forme, anneaux compris : il ne s'étire qu'entre eux. En mètres.
const ENDS = { joint: 0.01, tip: 0.006 };
// D'où à où la paume suit la base de ses doigts, puis celle de son pouce, en mètres depuis le poignet : plus près, elle ne
// bouge pas, et reste dans son anneau.
const FOLLOWS = { fingers: [0.055, 0.095], thumb: [0.012, 0.047] } as const;

/** De combien se déplace la base de ce doigt, en mètres, vue de sa main. */
function shiftOf(finger: string, mark: string): Vector3 {
  const [back = 0, ahead = 0, toThumb = 0] = FINGERS[finger]?.base ?? [];
  return new Vector3(mark === 'R' ? back : -back, ahead, toThumb).divideScalar(1000);
}

/** Où part cet os dans son parent, une fois les doigts à leur longueur et à leur place ; `name` finit par la marque de sa main. */
export function placedBone(name: string, translation: Vector3): Vector3 {
  const [, finger = '', rank, mark = ''] = /^(\w+)\.0([123])\.([LR])$/.exec(name) ?? [];
  const lengths = FINGERS[finger]?.lengths;
  if (!lengths) return translation.clone();
  return rank === '1' ? shiftOf(finger, mark).add(translation) : translation.clone().multiplyScalar(lengths[Number(rank) - 2] ?? 1);
}

/** Un os d'un doigt, une fois à sa longueur et à sa place : d'où il part, et ce que devient sa peau. */
interface Placed {
  bone: number;
  outward: Matrix4;
  mover: (at: Vector3) => Moved;
}

/** Les trois os de ce doigt, de sa base à son bout. */
function placedFinger(rig: Rig, finger: string, mark: string): Placed[] {
  const { lengths, tip } = found(FINGERS[finger], finger);
  const [handIn, handOut] = [rig.inwardOf(`hand.${mark}`), rig.outwardOf(`hand.${mark}`)];
  const shift = shiftOf(finger, mark).applyQuaternion(new Quaternion().setFromRotationMatrix(handOut));
  const names = [1, 2, 3].map((rank) => `${finger}.0${String(rank)}.${mark}`);
  const placed: Placed[] = [];
  names.forEach((name, index) => {
    const [before, next, parent, times = 1] = [names[index - 1], names[index + 1], placed.at(-1), lengths[index]];
    const inward = rig.inwardOf(name);
    // Vu de l'os d'avant, il garde son orientation, et s'en approche ; le premier suit la base du doigt.
    const outward = before ? new Matrix4().multiplyMatrices(rig.inwardOf(before), rig.outwardOf(name)) : rig.outwardOf(name).clone();
    const start = new Vector3().setFromMatrixPosition(outward);
    outward.setPosition(before ? start.multiplyScalar(lengths[index - 1] ?? 1) : start.add(shift));
    if (parent) outward.premultiply(parent.outward);

    const length = next ? rig.seen(next, name).length() : tip / 1000;
    const [from, to] = [ENDS.joint, length - (next ? ENDS.joint : ENDS.tip)];
    const more = (times - 1) * length;
    const mover = (at: Vector3): Moved => {
      const seen = at.clone().applyMatrix4(inward);
      const share = MathUtils.inverseLerp(from, to, seen.y);
      const stretch = new Vector3(1, share > 0 && share < 1 ? 1 + more / (to - from) : 1, 1);
      const moved = seen.setY(seen.y + more * MathUtils.clamp(share, 0, 1)).applyMatrix4(outward);
      if (finger === 'thumb' && !before) moved.addScaledVector(shift, followed(at.clone().applyMatrix4(handIn).y, FOLLOWS.thumb) - 1);
      return { at: moved, times: stretch };
    };
    placed.push({ bone: rig.rank(name), outward, mover });
  });
  return placed;
}

/** De combien, de 0 à 1, la paume suit une base de doigt, à cette distance du poignet. */
function followed(y: number, [from, to]: readonly [number, number]): number {
  return MathUtils.clamp(MathUtils.inverseLerp(from, to, y), 0, 1);
}

/** Ce que devient la peau de la paume : son bord suit la base des doigts, d'un doigt à l'autre. */
function placedPalm(rig: Rig, mark: string): (at: Vector3) => Moved {
  const hand = `hand.${mark}`;
  const [inward, outward] = [rig.inwardOf(hand), rig.outwardOf(hand)];
  const edge = (axis: 'x' | 'y' | 'z'): Profile =>
    ACROSS.map((finger) => [rig.seen(`${finger}.01.${mark}`, hand).z, shiftOf(finger, mark)[axis]]);
  const [x, y, z] = [edge('x'), edge('y'), edge('z')];
  return (at) => {
    const seen = at.clone().applyMatrix4(inward);
    const shift = new Vector3(valueAt(x, seen.z), valueAt(y, seen.z), valueAt(z, seen.z));
    return { at: seen.addScaledVector(shift, followed(seen.y, FOLLOWS.fingers)).applyMatrix4(outward) };
  };
}

/** Les os, une fois les doigts à leur longueur et à leur place, et ce que devient leur peau. */
export function resized(rig: Rig): { rig: Rig; skin: (vertex: Vertex) => Vertex } {
  const inward = [...rig.inward];
  const movers = new Map<number, (at: Vector3) => Moved>();
  for (const mark of MARKS) {
    movers.set(rig.rank(`hand.${mark}`), placedPalm(rig, mark));
    for (const { bone, outward, mover } of Object.keys(FINGERS).flatMap((finger) => placedFinger(rig, finger, mark))) {
      inward[bone] = outward.clone().invert();
      movers.set(bone, mover);
    }
  }
  return { rig: new Rig(rig.names, inward), skin: (vertex) => carried(vertex, rig, movers) };
}
