import { type BufferGeometry, Vector3 } from 'three';

/** Le contour d'une forme posée à y = 0 : son plus grand rayon à chaque hauteur, tout autour. */
export interface Profile {
  height: number;
  /** De bas en haut, puis tour à tour depuis l'axe des x. */
  radii: readonly Float32Array[];
}

// L'épaisseur d'une tranche, en mètres, et le nombre de parts d'un tour.
const SLICE = 0.0025;
const SECTORS = 32;

function sectorOf(x: number, z: number): number {
  return Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * SECTORS) % SECTORS;
}

/** Lit le contour d'une forme sur ses triangles, par des points assez serrés pour n'y laisser aucun trou. */
export function profileOf(geometry: BufferGeometry): Profile {
  const { position } = geometry.attributes;
  const radii: Float32Array[] = [];
  let height = 0;
  if (!position) return { height, radii };
  const [a, b, c, at] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const count = geometry.index?.count ?? position.count;
  for (let first = 0; first < count; first += 3) {
    [a, b, c].forEach((corner, index) => {
      corner.fromBufferAttribute(position, geometry.index?.getX(first + index) ?? first + index);
    });
    height = Math.max(height, a.y, b.y, c.y);
    const longest = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
    const parts = Math.max(1, Math.ceil((2 * longest) / SLICE));
    for (let one = 0; one <= parts; one += 1) {
      for (let two = 0; one + two <= parts; two += 1) {
        at.copy(a).multiplyScalar((parts - one - two) / parts);
        at.addScaledVector(b, one / parts).addScaledVector(c, two / parts);
        const ring = (radii[Math.max(0, Math.floor(at.y / SLICE))] ??= new Float32Array(SECTORS));
        const sector = sectorOf(at.x, at.z);
        ring[sector] = Math.max(ring[sector] ?? 0, Math.hypot(at.x, at.z));
      }
    }
  }
  return { height, radii };
}

/**
 * De combien un point, vu du pied de cette forme, y est enfoncé, si on la grossit de `margin` : sa
 * distance au bord, de côté ou par le dessus ; 0 s'il est dehors.
 */
export function depthIn({ height, radii }: Profile, x: number, y: number, z: number, margin = 0): number {
  if (y < 0 || y >= height + margin) return 0;
  const radius = radii[Math.min(radii.length - 1, Math.floor(y / SLICE))]?.[sectorOf(x, z)] ?? 0;
  return Math.max(0, Math.min(radius + margin - Math.hypot(x, z), height + margin - y));
}
