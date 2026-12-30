import { MathUtils, type Object3D, Vector3 } from 'three';
import type { ArmAt, BodyAt, Folds, Instant } from '../scripts/look/motion';
import type { Side } from '../src/scene/arm';
import { boneOf } from './player-model';
import type { SeatedTable } from './seated-table';

const FINGERS = ['thumb', 'f_index', 'f_middle', 'f_ring', 'f_pinky'];

/** Les deux joueurs tels que three.js les place à cet instant ; `at` nomme le demi-coup. */
export function instantOf(table: SeatedTable, seconds: number, at: string): Instant {
  const { leading } = table.play;
  return {
    seconds,
    at,
    bodies: { w: bodyAt(table.white, 1), b: bodyAt(table.black, -1) },
    playing: leading && { ...leading, holding: leading.holding?.name, piece: leading.holding?.position.clone() },
  };
}

function bodyAt(body: Object3D, turn: 1 | -1): BodyAt {
  // Une fois pour tous les os : chacun à son tour, une partie entière en prendrait un cinquième de plus.
  body.updateWorldMatrix(true, true);
  // Vu de sa place : celle des noirs est la même, après un demi-tour.
  const seen = (bone: string) =>
    new Vector3().setFromMatrixPosition(boneOf(body, bone).matrixWorld).multiply(new Vector3(turn, 1, turn));
  const armAt = (side: Side): ArmAt => {
    const mark = side === 'right' ? 'R' : 'L';
    return {
      shoulder: seen(`upper_arm${mark}`),
      elbow: seen(`forearm${mark}`),
      hand: seen(`hand${mark}`),
      wrist: between(body, `forearm${mark}`, `hand${mark}`),
      fingers: FINGERS.map((finger) => folds(body, finger, mark)),
    };
  };
  return { head: seen('head'), back: seen('spine003'), right: armAt('right'), left: armAt('left') };
}

/** L'angle entre deux os, en degrés, là où three.js les a placés en dernier. */
function between(body: Object3D, one: string, other: string): number {
  // Dans ce modèle, un os va le long de son axe y.
  const [from, to] = [one, other].map((name) => new Vector3().setFromMatrixColumn(boneOf(body, name).matrixWorld, 1));
  return MathUtils.radToDeg(from?.angleTo(to ?? from) ?? NaN);
}

function folds(body: Object3D, finger: string, mark: 'R' | 'L'): Folds {
  const [first, second, third] = [`${finger}01${mark}`, `${finger}02${mark}`, `${finger}03${mark}`];
  return [between(body, `hand${mark}`, first), between(body, first, second), between(body, second, third)];
}

/** Les angles d'un doigt, en degrés : de sa base avec l'axe de la main, puis à ses deux plis. */
export function foldsOf(body: Object3D, finger: string, side: Side): Folds {
  body.updateWorldMatrix(true, true);
  return folds(body, finger, side === 'right' ? 'R' : 'L');
}
