import { MathUtils, PerspectiveCamera, Spherical } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BOARD } from './board';
import { SETTINGS, type View } from './settings';
import { TABLE } from './table';

const VERTICAL_FOV = 35;
// À mi-hauteur des pièces : la caméra tourne autour du milieu de l'échiquier, ou d'un
// point voisin à la même hauteur.
const TARGET_HEIGHT = TABLE.height + BOARD.thickness + 0.03;

/**
 * Jusqu'où la caméra se tourne et s'approche. Elle reste plus haut que le point
 * visé, donc au-dessus de la table, et au plus bas et au plus près, au-dessus du roi.
 */
export const LIMITS = {
  lowest: 12,
  /** À la verticale exacte, plus rien ne dirait de quel côté de la table on est. */
  highest: 89.9,
  distance: 0.4,
  /** Le plus grand rayon d'une vue : au-delà, la table se perd au loin. */
  radius: 1.5,
  /** De combien le point visé s'écarte du milieu : il ne quitte pas la table. */
  pan: 0.4,
} as const;

/** Une caméra qui se tourne à la main autour de l'échiquier, dans l'élément qui la montre. */
export class TableCamera extends PerspectiveCamera {
  private readonly controls: OrbitControls;

  constructor(view: View = SETTINGS.near, element?: HTMLElement) {
    super(VERTICAL_FOV, 1, 0.03, 50);
    this.controls = new OrbitControls(this, element);
    this.controls.cursor.set(0, TARGET_HEIGHT, 0);
    this.controls.maxTargetRadius = LIMITS.pan;
    // Glisser à deux doigts déplace le point visé à plat, jamais sous la table.
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = LIMITS.distance;
    this.controls.minPolarAngle = MathUtils.degToRad(90 - LIMITS.highest);
    this.controls.maxPolarAngle = MathUtils.degToRad(90 - LIMITS.lowest);
    this.controls.maxDistance = this.distanceFor(LIMITS.radius);
    this.place(view);
  }

  /** La vue du moment : la donner à `place` y ramène, sur n'importe quel écran. */
  get current(): View {
    const { target } = this.controls;
    const seen = new Spherical().setFromVector3(this.position.clone().sub(target));
    return {
      azimuth: MathUtils.radToDeg(seen.theta),
      elevation: 90 - MathUtils.radToDeg(seen.phi),
      radius: seen.radius * Math.sin(this.halfAngle),
      x: target.x,
      z: target.z,
    };
  }

  /** Va d'un coup à cette vue, ou à la plus proche que permettent les limites. */
  place({ azimuth, elevation, radius, x, z }: View): void {
    this.controls.target.set(x, TARGET_HEIGHT, z);
    this.position
      .setFromSphericalCoords(
        this.distanceFor(radius),
        MathUtils.degToRad(90 - Math.min(elevation, LIMITS.highest)),
        MathUtils.degToRad(azimuth),
      )
      .add(this.controls.target);
    this.controls.update(0);
    this.updateMatrixWorld();
  }

  /** Suit les proportions de l'image : ce qui y tenait tout juste y tient encore. */
  resize(aspect: number): void {
    const { current } = this;
    this.aspect = aspect;
    this.updateProjectionMatrix();
    this.controls.maxDistance = this.distanceFor(LIMITS.radius);
    this.place(current);
  }

  /** Le lent mouvement autour de la table, en tours par minute ; 0 l'arrête. */
  set turns(turns: number) {
    this.controls.autoRotate = turns !== 0;
    this.controls.autoRotateSpeed = turns;
  }

  /** Vrai quand la caméra tourne seule : l'image change à chaque instant. */
  get turning(): boolean {
    return this.controls.autoRotate;
  }

  /** Fait passer ce temps, en secondes, sur le lent mouvement. */
  turn(seconds: number): void {
    this.controls.update(seconds);
  }

  /** Prévient à chaque mouvement, de la main ou non. */
  onMove(moved: () => void): void {
    this.controls.addEventListener('change', moved);
  }

  /** La moitié de l'angle de vue, dans le sens le plus étroit de l'image. */
  private get halfAngle(): number {
    const vertical = MathUtils.degToRad(this.fov / 2);
    return Math.min(vertical, Math.atan(Math.tan(vertical) * this.aspect));
  }

  private distanceFor(radius: number): number {
    return radius / Math.sin(this.halfAngle);
  }
}
