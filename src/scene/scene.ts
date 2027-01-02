import { Chess } from 'chess.js';
import {
  CircleGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Scene,
} from 'three';
import { positionOf } from '../game/position';
import { createBoard } from './board';
import type { TableClock } from './clock';
import type { Decor } from './decor/decor';
import { type PieceSet, createPieces } from './pieces';
import { type Light, SETTINGS } from './settings';
import { TABLE, createTable } from './table';

const FLOOR_RADIUS = 4;
// Demi-côté de la zone où la lumière calcule des ombres : la table et ses abords.
const SHADOW_HALF_SIZE = 1.1;
// D'assez loin pour que la table entière soit devant, d'où que vienne la lumière.
const LIGHT_DISTANCE = 4;

/**
 * La scène complète, sans caméra ni rendu : elle se construit sans navigateur.
 * Qui anime les pièces donne les siennes ; sinon, elles sont à leur départ. La pendule, si
 * on en donne une, se pose sur la table, et les pièces l'évitent tant qu'elle se voit.
 */
export function createScene(
  pieces: PieceSet = createPieces(positionOf(new Chess())),
  light: Light = SETTINGS.light,
  clock?: TableClock,
): Scene {
  const scene = new Scene();
  scene.background = new Color(0x1d1a17);

  const floor = new Mesh(
    new CircleGeometry(FLOOR_RADIUS, 64),
    new MeshStandardMaterial({ color: 0x4a4038, roughness: 0.9 }),
  );
  floor.name = 'floor';
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const board = createBoard();
  board.position.y = TABLE.height;
  board.add(pieces);
  pieces.aside.position.y = TABLE.height;
  const table = createTable();
  table.add(board, pieces.aside);
  if (clock) {
    clock.position.y = TABLE.height;
    // Un pan vers l'échiquier, comme en tournoi : elle se lit de côté, d'où regarde la page, et de biais de
    // la place de chacun.
    clock.rotation.y = Math.PI / 2;
    table.add(clock);
    pieces.obstacle = clock;
  }
  scene.add(table);

  const ambient = new HemisphereLight(0xfff1dc, 0x3a2f28);
  ambient.name = 'ambient-light';
  scene.add(ambient);

  const key = new DirectionalLight(0xfff0d8);
  key.name = 'key-light';
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -SHADOW_HALF_SIZE;
  key.shadow.camera.right = SHADOW_HALF_SIZE;
  key.shadow.camera.top = SHADOW_HALF_SIZE;
  key.shadow.camera.bottom = -SHADOW_HALF_SIZE;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 8;
  // Sans ce décalage, une surface éclairée s'ombre elle-même par bandes ; plus
  // grand, il décollerait les pièces de leur ombre.
  key.shadow.normalBias = 0.002;
  scene.add(key);

  setLight(scene, light);
  return scene;
}

/** Met la table dans ce décor, à la place du sol, des lumières et du meuble d'avant ; ce qui est posé dessus n'en bouge pas. */
export function enterDecor(scene: Scene, { group, table, background, reflection, plan }: Decor): void {
  for (const name of ['floor', 'ambient-light', 'key-light']) scene.getObjectByName(name)?.removeFromParent();
  const old = scene.getObjectByName('table');
  old?.remove(...old.children.filter(({ name }) => name === 'table-top' || name === 'table-leg'));
  old?.add(table);
  scene.add(group);
  scene.background = background;
  scene.environment = reflection;
  scene.environmentIntensity = plan.ambient;
}

/** Règle les deux lumières de la scène. */
export function setLight(scene: Scene, { azimuth, elevation, key, ambient }: Light): void {
  for (const light of scene.children) {
    if (light instanceof HemisphereLight) {
      light.intensity = ambient;
    } else if (light instanceof DirectionalLight) {
      light.intensity = key;
      light.position.setFromSphericalCoords(
        LIGHT_DISTANCE,
        MathUtils.degToRad(90 - elevation),
        MathUtils.degToRad(azimuth),
      );
    }
  }
}
