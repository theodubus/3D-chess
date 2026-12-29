import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { TABLE } from './table';

const VERTICAL_FOV = 35;
// D'où l'on regarde la table : de face, un peu à droite, d'au-dessus.
const VIEW_DIRECTION = new Vector3(0.45, 0.75, 1).normalize();
const TARGET = new Vector3(0, TABLE.height / 2, 0);
const TABLE_RADIUS = Math.hypot(TABLE.width, TABLE.height, TABLE.depth) / 2;

export function createCamera(): PerspectiveCamera {
  return new PerspectiveCamera(VERTICAL_FOV, 1, 0.1, 50);
}

/**
 * Place la caméra à la distance d'où la table tient en entier dans l'image,
 * qu'elle soit plus large que haute ou l'inverse (un téléphone tenu droit).
 */
export function frameTable(camera: PerspectiveCamera, aspect: number): void {
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  const halfVertical = MathUtils.degToRad(camera.fov / 2);
  const halfHorizontal = Math.atan(Math.tan(halfVertical) * aspect);
  const distance = TABLE_RADIUS / Math.sin(Math.min(halfVertical, halfHorizontal));

  camera.position.copy(TARGET).addScaledVector(VIEW_DIRECTION, distance);
  camera.lookAt(TARGET);
  camera.updateMatrixWorld();
}
