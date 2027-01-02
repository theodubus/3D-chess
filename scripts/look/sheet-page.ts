// La page que `sheet.ts` photographie : les images d'un demi-coup, à pas fixe, côte à côte.
// Ses options arrivent dans l'adresse, et ce qu'on n'y dit pas vaut ce que vaut la page.
import { WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXAMPLES } from '../../src/game/examples';
import { readPgn } from '../../src/game/pgn';
import { Playback } from '../../src/game/playback';
import { STEP_SECONDS } from '../../src/game/steps';
import playerModel from '../../src/scene/assets/player.glb?url';
import { TableCamera } from '../../src/scene/camera';
import { TableClock } from '../../src/scene/clock';
import salonModel from '../../src/scene/assets/salon.bin?url';
import { decorFinder } from '../../src/scene/decor/develop';
import salon from '../../src/scene/decor/salon.json';
import { createPieces } from '../../src/scene/pieces';
import { seatPlayers } from '../../src/scene/players';
import { createScene, enterDecor } from '../../src/scene/scene';
import { SeatedPlay } from '../../src/scene/seated-play';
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

const pgn = query.get('pgn') ?? EXAMPLES[number('game', 0)]?.pgn;
if (pgn === undefined) throw new Error(`--game va de 0 à ${String(EXAMPLES.length - 1)}`);
const game = readPgn(pgn);
if (ply < 1 || ply > game.plies.length) throw new Error(`--ply va de 1 à ${String(game.plies.length)}`);

const pieces = createPieces(game.start);
// `--clock 299,754,b` : 4:59 aux blancs, 12:34 aux noirs, et c'est aux noirs de jouer.
const [white, black, running] = (query.get('clock') ?? '').split(',');
const clock = new TableClock();
clock.visible = query.has('clock');
clock.show(
  { w: (Number(white) || 0) * 1000, b: (Number(black) || 0) * 1000 },
  running === 'w' || running === 'b' ? running : null,
);
const scene = createScene(pieces, SETTINGS.light, clock);
const stage = new SeatedPlay(pieces);
const playback = new Playback(stage, game);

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

// `--plain` : la table nue, sans le salon.
const loader = new GLTFLoader();
const decor = query.has('plain') ? undefined : await decorFinder(loader, salonModel, salon, renderer)();
if (decor) enterDecor(scene, decor);
// `--alone` : personne à table, les pièces se déplacent seules.
if (!query.has('alone')) scene.add(seatPlayers((await loader.loadAsync(playerModel)).scene, stage, decor));

/** Un pas de tout ce qui bouge : la partie, et ce que font les joueurs entre deux gestes. */
const step = () => {
  playback.advance(STEP_SECONDS);
  stage.live(STEP_SECONDS);
};
const begin = () => {
  // `--played` : la partie se joue depuis le début, comme la mesure la joue ; les mains sont alors où elle les a vues.
  if (query.has('played')) {
    playback.goTo(0);
    playback.play();
    while (playback.moving && playback.ply !== game.plies[ply - 1]) step();
    return;
  }
  playback.goTo(ply - 1);
  // `--before 19` : les joueurs attendent d'abord, et leur main gauche change de place.
  for (let waited = 0; waited < number('before', 0); waited += STEP_SECONDS) stage.live(STEP_SECONDS);
  playback.next();
};
begin();
let steps = 0;
// Le demi-coup ne commence qu'au premier pas.
do {
  step();
  steps += 1;
} while (playback.moving && playback.ply === game.plies[ply - 1]);

begin();
// `--after 1` : la planche va une seconde plus loin, le temps que les mains rentrent.
const every = (steps + number('after', 0) / STEP_SECONDS) / Math.max(1, tiles - 1);
for (let tile = 0, done = 0; tile < tiles; tile += 1) {
  const before = done;
  for (; done < Math.round(tile * every); done += 1) step();
  stage.pose();
  // La première image laisse à chaque coussin le temps de céder.
  decor?.live(tile ? (done - before) * STEP_SECONDS : 1, camera.position, { w: stage.leanOf('w'), b: stage.leanOf('b') });
  const x = (tile % columns) * width;
  const y = (rows - 1 - Math.floor(tile / columns)) * height;
  renderer.setViewport(x, y, width, height);
  renderer.setScissor(x, y, width, height);
  renderer.render(scene, camera);
}

// Le dernier pas peut déjà commencer le demi-coup suivant.
const { number: move, color, san } = game.plies[ply - 1] ?? { number: 0, color: 'w', san: '' };
const seconds = (steps * STEP_SECONDS).toFixed(2);
canvas.dataset.ready = `${String(move)}${color === 'w' ? '.' : '…'} ${san}, ${seconds} s`;
