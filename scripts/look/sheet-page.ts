// La page que `sheet.ts` photographie : les images d'un demi-coup, à pas fixe, côte à côte.
// Ses options arrivent dans l'adresse, et ce qu'on n'y dit pas vaut ce que vaut la page.
import { WebGLRenderer } from 'three';
import { EXAMPLES } from '../../src/game/examples';
import { readPgn } from '../../src/game/pgn';
import { Playback } from '../../src/game/playback';
import { STEP_SECONDS } from '../../src/game/steps';
import { TableCamera } from '../../src/scene/camera';
import { createPieces } from '../../src/scene/pieces';
import { createScene } from '../../src/scene/scene';
import { SETTINGS } from '../../src/scene/settings';
import { elementOf } from '../../src/ui/element';

const query = new URLSearchParams(location.search);
const number = (name: string, otherwise: number) => {
  const value = Number(query.get(name) ?? otherwise);
  if (Number.isNaN(value)) throw new Error(`--${name} attend un nombre`);
  return value;
};

const [width, height] = [number('width', 480), number('height', 360)];
const [tiles, columns] = [number('tiles', 12), number('columns', 4)];
const rows = Math.ceil(tiles / columns);
const ply = number('ply', 1);

const example = EXAMPLES[number('game', 0)];
if (!example) throw new Error(`--game va de 0 à ${String(EXAMPLES.length - 1)}`);
const game = readPgn(example.pgn);
if (ply < 1 || ply > game.plies.length) throw new Error(`--ply va de 1 à ${String(game.plies.length)}`);

const pieces = createPieces(game.start);
const scene = createScene(pieces);
const playback = new Playback(pieces, game);

const view = query.get('view') === 'far' ? SETTINGS.far : SETTINGS.near;
const camera = new TableCamera({
  azimuth: number('azimuth', view.azimuth),
  elevation: number('elevation', view.elevation),
  radius: number('radius', view.radius),
  x: number('x', view.x),
  z: number('z', view.z),
});
camera.resize(width / height);

const canvas = elementOf('#sheet', HTMLCanvasElement);
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.setSize(width * columns, height * rows);
renderer.setScissorTest(true);

const begin = () => {
  playback.goTo(ply - 1);
  playback.next();
};
begin();
let steps = 0;
for (; playback.moving; steps += 1) playback.advance(STEP_SECONDS);

begin();
const every = steps / Math.max(1, tiles - 1);
for (let tile = 0, step = 0; tile < tiles; tile += 1) {
  for (; step < Math.round(tile * every); step += 1) playback.advance(STEP_SECONDS);
  const x = (tile % columns) * width;
  const y = (rows - 1 - Math.floor(tile / columns)) * height;
  renderer.setViewport(x, y, width, height);
  renderer.setScissor(x, y, width, height);
  renderer.render(scene, camera);
}

const { number: move, color, san } = playback.ply ?? { number: 0, color: 'w', san: '' };
const seconds = (steps * STEP_SECONDS).toFixed(2);
canvas.dataset.ready = `${example.name}, ${String(move)}${color === 'w' ? '.' : '…'} ${san}, ${seconds} s`;
