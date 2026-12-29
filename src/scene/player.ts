import type { Object3D, Vector3 } from 'three';
import type { Limb } from './limb';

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

/** Ce que le corps a fait pour une posture : ce qu'un test mesure. */
export interface Pose {
  arm: Limb;
  /** De combien le dos s'est penché, en degrés. */
  lean: number;
  /** Où pincent vraiment les doigts : plus près que demandé, si c'était trop loin. */
  grip: Vector3;
}

/** Quelqu'un d'assis à la table, qui prend la posture qu'on lui demande, quel que soit son corps. */
export interface Player extends Object3D {
  pose(posture: Posture): Pose;
}
