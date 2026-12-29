import { WebGLRenderer } from 'three';
import { EXAMPLES } from './game/examples';
import { readPgn } from './game/pgn';
import { Playback } from './game/playback';
import { STEP_SECONDS } from './game/steps';
import { TableCamera } from './scene/camera';
import { createChair } from './scene/chair';
import { Mannequin } from './scene/mannequin';
import { createPieces } from './scene/pieces';
import { loadRiggedPlayer } from './scene/rigged-player';
import { createScene } from './scene/scene';
import { SeatedPlay } from './scene/seated-play';
import { elementOf } from './ui/element';

// Une planche à pas fixe d'un demi-coup : `sheet.html?game=2&ply=7&tiles=12&azimuth=125`.
const query = new URLSearchParams(location.search);
const number = (name: string, otherwise: number) => Number(query.get(name) ?? otherwise);

const game = readPgn(EXAMPLES[number('game', 2)]?.pgn ?? '');
const pieces = createPieces(game.start);
// `player=formes` revient au mannequin en formes simples, pour comparer.
const player = query.get('player') === 'formes' ? new Mannequin() : await loadRiggedPlayer();
const scene = createScene(pieces, {
  azimuth: number('light', 120),
  elevation: 55,
  key: 2.4,
  ambient: 1.1,
});
scene.add(player, createChair());
const play = new SeatedPlay(pieces, player);
const playback = new Playback(play, game);
const [width, height] = [number('width', 480), number('height', 360)];
const [tiles, columns] = [number('tiles', 12), number('columns', 4)];

const canvas = elementOf('#sheet', HTMLCanvasElement);
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.setSize(width * columns, height * Math.ceil(tiles / columns));
renderer.setScissorTest(true);
const camera = new TableCamera({
  azimuth: number('azimuth', 125),
  elevation: number('elevation', 24),
  radius: number('radius', 0.5),
  x: number('x', 0),
  z: number('z', 0.12),
});
camera.resize(width / height);

const start = () => {
  playback.goTo(number('ply', 1) - 1);
  playback.next();
};
start();
let steps = 0;
for (; playback.moving; steps += 1) playback.advance(STEP_SECONDS);

start();
const every = steps / Math.max(1, tiles - 1);
for (let tile = 0, step = 0; tile < tiles; tile += 1) {
  for (; step < Math.round(tile * every); step += 1) playback.advance(STEP_SECONDS);
  const [column, row] = [tile % columns, Math.floor(tile / columns)];
  const y = height * (Math.ceil(tiles / columns) - 1 - row);
  renderer.setViewport(column * width, y, width, height);
  renderer.setScissor(column * width, y, width, height);
  renderer.render(scene, camera);
}
document.title = `prête ${(steps * STEP_SECONDS).toFixed(2)} s`;
