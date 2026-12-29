import { readPgn } from '../game/pgn';
import { Playback } from '../game/playback';
import { TableCamera } from '../scene/camera';
import { HAND } from '../scene/carry';
import { createChair } from '../scene/chair';
import type { Mannequin } from '../scene/mannequin';
import { createPieces } from '../scene/pieces';
import { createScene, setLight } from '../scene/scene';
import { SeatedPlay } from '../scene/seated-play';
import { SETTINGS, type Settings } from '../scene/settings';
import { type ViewRenderer, renderView } from '../scene/view';
import { elementOf } from './element';
import { connectPgnPanel } from './pgn-panel';
import { connectSettingsPanel } from './settings-panel';
import { watchVersion } from './version';

// Une page cachée ne reçoit plus d'images : à son retour, la partie reprend où
// elle était au lieu de rattraper d'un coup le temps passé.
const LONGEST_FRAME = 100;

/** Branche les commandes de la page sur cette partie, et la partie sur la scène. */
export function startPage(
  renderer: ViewRenderer,
  pgn: string,
  settings: Settings = SETTINGS,
  player?: Mannequin,
): void {
  const game = readPgn(pgn);
  const pieces = createPieces(game.start);
  const scene = createScene(pieces);
  const view = elementOf('#view', HTMLCanvasElement);
  const camera = new TableCamera(settings.near, view);
  if (player) scene.add(player, createChair());
  const playback = new Playback(player ? new SeatedPlay(pieces, player) : pieces, game);

  const status = elementOf('#status', HTMLOutputElement);
  const start = elementOf('#start', HTMLButtonElement);
  const previous = elementOf('#previous', HTMLButtonElement);
  const play = elementOf('#play', HTMLButtonElement);
  const next = elementOf('#next', HTMLButtonElement);
  const speed = elementOf('#speed', HTMLSelectElement);
  const notice = elementOf('#notice', HTMLElement);

  const refresh = () => {
    const { ply } = playback;
    const move = ply
      ? `${String(ply.number)}${ply.color === 'w' ? '.' : '…'} ${ply.san}`
      : 'Position de départ';
    // Récrit à chaque image, le même texte serait relu par un lecteur d'écran.
    if (status.textContent !== move) status.textContent = move;
    start.disabled = playback.atStart;
    previous.disabled = playback.atStart;
    next.disabled = playback.atEnd;
    play.setAttribute('aria-label', playback.playing ? 'Pause' : 'Lecture');
  };

  // Les images ne se demandent que tant que quelque chose bouge.
  let drawing = false;
  let last: number | undefined;
  const draw = (now: number) => {
    const seconds = Math.min(now - (last ?? now), LONGEST_FRAME) / 1000;
    playback.advance(seconds);
    camera.turn(seconds);
    renderer.render(scene, camera);
    refresh();
    drawing = playback.moving || camera.turning;
    last = drawing ? now : undefined;
    if (drawing) requestAnimationFrame(draw);
  };
  const wake = () => {
    refresh();
    if (!drawing) requestAnimationFrame(draw);
    drawing = true;
  };
  const onClick = (button: HTMLButtonElement, act: () => void) => {
    button.addEventListener('click', () => {
      act();
      wake();
    });
  };

  onClick(start, () => {
    playback.goTo(0);
  });
  onClick(previous, () => {
    playback.previous();
  });
  onClick(play, () => {
    if (playback.playing) playback.pause();
    else playback.play();
  });
  onClick(next, () => {
    playback.next();
  });
  onClick(elementOf('#far', HTMLButtonElement), () => {
    camera.place(settings.far);
  });
  onClick(elementOf('#near', HTMLButtonElement), () => {
    camera.place(settings.near);
  });

  let handSpeed = settings.speed;
  const setSpeed = () => {
    playback.speed = Number(speed.value) * handSpeed;
  };
  speed.addEventListener('change', setSpeed);
  const apply = (tuned: Settings) => {
    camera.place(tuned.near);
    camera.turns = tuned.turns;
    setLight(scene, tuned.light);
    pieces.hand = { ...HAND, ...tuned.hand };
    handSpeed = tuned.speed;
    setSpeed();
  };
  const panel = connectSettingsPanel(settings, (tuned) => {
    apply(tuned);
    wake();
  });
  camera.onMove(() => {
    panel.show(camera.current);
    wake();
  });
  apply(settings);
  if (camera.turning) wake();

  connectPgnPanel((chosen, others) => {
    notice.hidden = !others;
    playback.load(chosen);
    playback.play();
    wake();
  });

  new ResizeObserver(() => {
    renderView(renderer, scene, camera, {
      width: view.clientWidth,
      height: view.clientHeight,
      pixelRatio: window.devicePixelRatio,
    });
  }).observe(view);
  refresh();
  watchVersion();
}
