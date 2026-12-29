import { Chess } from 'chess.js';
import {
  CircleGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Scene,
} from 'three';
import { positionOf } from '../game/position';
import { createBoard } from './board';
import { createPieces } from './pieces';
import { TABLE, createTable } from './table';

const FLOOR_RADIUS = 4;
// Demi-côté de la zone où la lumière calcule des ombres : la table et ses abords.
const SHADOW_HALF_SIZE = 1.1;

/**
 * La scène complète, sans caméra ni rendu : elle se construit sans navigateur.
 * Qui anime les pièces donne les siennes ; sinon, elles sont à leur départ.
 */
export function createScene(pieces: Object3D = createPieces(positionOf(new Chess()))): Scene {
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
  const table = createTable();
  table.add(board);
  scene.add(table);

  const ambient = new HemisphereLight(0xfff1dc, 0x3a2f28, 0.9);
  ambient.name = 'ambient-light';
  scene.add(ambient);

  const key = new DirectionalLight(0xfff0d8, 2.6);
  key.name = 'key-light';
  key.position.set(1.6, 3.2, 1.8);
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

  return scene;
}
