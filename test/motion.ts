import { MathUtils, type Object3D, Vector3 } from 'three';
import type { ArmAt, BodyAt, Folds, Instant } from '../scripts/look/motion';
import type { Side } from '../src/scene/arm';
import { boneAt, wristAt } from './player-model';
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
  // Vu de sa place : celle des noirs est la même, après un demi-tour.
  const seen = (bone: string) => boneAt(body, bone).multiply(new Vector3(turn, 1, turn));
  const armAt = (side: Side): ArmAt => {
    const mark = side === 'right' ? 'R' : 'L';
    return {
      shoulder: seen(`upper_arm${mark}`),
      elbow: seen(`forearm${mark}`),
      hand: seen(`hand${mark}`),
      wrist: wristAt(body, side),
      fingers: FINGERS.map((finger) => foldsOf(body, finger, side)),
    };
  };
  return { head: seen('head'), back: seen('spine003'), right: armAt('right'), left: armAt('left') };
}

/** Les angles d'un doigt, en degrés : de sa base avec l'axe de la main, puis à ses deux plis. */
export function foldsOf(body: Object3D, finger: string, side: Side): Folds {
  const mark = side === 'right' ? 'R' : 'L';
  // Dans ce modèle, un os va le long de son axe y.
  const alongs = [`hand${mark}`, ...['01', '02', '03'].map((bone) => `${finger}${bone}${mark}`)].map((name) => {
    const bone = body.getObjectByName(`DEF-${name}`);
    if (!bone) throw new Error(`os absent : ${name}`);
    bone.updateWorldMatrix(true, false);
    return new Vector3().setFromMatrixColumn(bone.matrixWorld, 1).normalize();
  });
  const between = (one: number) => MathUtils.radToDeg((alongs[one] ?? new Vector3()).angleTo(alongs[one + 1] ?? new Vector3()));
  return [between(0), between(1), between(2)];
}
