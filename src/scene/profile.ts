import { type BufferGeometry, Vector3 } from 'three';

/** La finesse d'un contour : l'épaisseur d'une tranche, en mètres, et le nombre de parts d'un tour. */
export interface Grain {
  slice: number;
  sectors: number;
}

/** Le contour d'une forme posée à y = 0 : son plus grand rayon à chaque hauteur, tout autour. */
export interface Profile extends Grain {
  height: number;
  /** De bas en haut, puis tour à tour depuis l'axe des x. */
  radii: readonly Float32Array[];
}

/** Assez fin pour une pièce. */
const FINE: Grain = { slice: 0.0025, sectors: 32 };

function sectorOf(x: number, z: number, sectors: number): number {
  return Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * sectors) % sectors;
}

/** Lit le contour d'une forme sur ses triangles, par des points assez serrés pour n'y laisser aucun trou. */
export function profileOf(geometry: BufferGeometry, { slice, sectors } = FINE): Profile {
  const { position } = geometry.attributes;
  const radii: Float32Array[] = [];
  let height = 0;
  if (!position) return { slice, sectors, height, radii };
  const [a, b, c, at] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const count = geometry.index?.count ?? position.count;
  for (let first = 0; first < count; first += 3) {
    [a, b, c].forEach((corner, index) => {
      corner.fromBufferAttribute(position, geometry.index?.getX(first + index) ?? first + index);
    });
    height = Math.max(height, a.y, b.y, c.y);
    const longest = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
    const parts = Math.max(1, Math.ceil((2 * longest) / slice));
    for (let one = 0; one <= parts; one += 1) {
      for (let two = 0; one + two <= parts; two += 1) {
        at.copy(a).multiplyScalar((parts - one - two) / parts);
        at.addScaledVector(b, one / parts).addScaledVector(c, two / parts);
        const ring = (radii[Math.max(0, Math.floor(at.y / slice))] ??= new Float32Array(sectors));
        const sector = sectorOf(at.x, at.z, sectors);
        ring[sector] = Math.max(ring[sector] ?? 0, Math.hypot(at.x, at.z));
      }
    }
  }
  return { slice, sectors, height, radii };
}

/** Le rayon de cette forme à cette hauteur, du côté de ce point. */
function radiusAt({ slice, sectors, radii }: Profile, x: number, y: number, z: number): number {
  return radii[Math.min(radii.length - 1, Math.floor(y / slice))]?.[sectorOf(x, z, sectors)] ?? 0;
}

/**
 * De combien un point, vu du pied de cette forme, y est enfoncé, si on la grossit de `margin` : sa
 * distance au bord, de côté ou par le dessus ; 0 s'il est dehors.
 */
export function depthIn(profile: Profile, x: number, y: number, z: number, margin = 0): number {
  const top = profile.height + margin;
  if (y < 0 || y >= top) return 0;
  return Math.max(0, Math.min(radiusAt(profile, x, y, z) + margin - Math.hypot(x, z), top - y));
}

/** La même mesure, de côté seulement : pour une forme qu'une autre continue en haut et en bas. */
export function depthAround(profile: Profile, x: number, y: number, z: number): number {
  if (y < 0 || y >= profile.height) return 0;
  return Math.max(0, radiusAt(profile, x, y, z) - Math.hypot(x, z));
}
