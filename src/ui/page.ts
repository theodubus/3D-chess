import type { Object3D } from 'three';
import type { Player, StartPlayer } from '../engine/player';
import { LiveGame } from '../game/live';
import { readPgn } from '../game/pgn';
import { Playback } from '../game/playback';
import { StepClock } from '../game/steps';
import { TableCamera } from '../scene/camera';
import { HAND } from '../scene/carry';
import { TableClock } from '../scene/clock';
import type { Decor } from '../scene/decor/decor';
import { createPieces } from '../scene/pieces';
import { seatPlayers } from '../scene/players';
import { createScene, enterDecor, setLight } from '../scene/scene';
import { SeatedPlay } from '../scene/seated-play';
import { SETTINGS, type Settings } from '../scene/settings';
import { Sharpness, type ViewRenderer, renderView } from '../scene/view';
import { elementOf } from './element';
import { describeEnd } from './ending';
import { connectLivePanel } from './live-panel';
import { connectPgnPanel } from './pgn-panel';
import { connectSettingsPanel } from './settings-panel';
import { watchVersion } from './version';

// Une page cachée ne reçoit plus d'images : à son retour, la partie reprend où
// elle était au lieu de rattraper d'un coup le temps passé.
const LONGEST_FRAME = 100;
// Quand les joueurs ne font que respirer, une image sur deux suffit : trente par seconde, en millisecondes.
const BREATHING_FRAME = 1000 / 32;
// Le temps qu'une main qui cherche son chemin prend au plus à chaque image, en millisecondes : ce qui ne tient pas
// attend l'image suivante, et la main avec. Où dessiner est plus long, la moitié du temps d'une image.
const THINKING = 8;

/**
 * Branche les commandes de la page sur cette partie, et la partie sur la scène. Une partie en
 * direct n'est proposée que si `findPlayer` trouve un moteur. Les joueurs s'assoient quand
 * `findModel` trouve leur modèle, dans le décor que trouve `findDecor` ; sans eux, les pièces se
 * déplacent seules, sur une table nue.
 */
export function startPage(
  renderer: ViewRenderer,
  pgn: string,
  settings: Settings = SETTINGS,
  findPlayer: () => Promise<StartPlayer | undefined> = () => Promise.resolve(undefined),
  findModel: () => Promise<Object3D | undefined> = () => Promise.resolve(undefined),
  findDecor: () => Promise<Decor | undefined> = () => Promise.resolve(undefined),
): void {
  const game = readPgn(pgn);
  const pieces = createPieces(game.start);
  const clock = new TableClock();
  clock.visible = false;
  const scene = createScene(pieces, settings.light, clock);
  const view = elementOf('#view', HTMLCanvasElement);
  const camera = new TableCamera(settings.near, view);
  const sharpness = new Sharpness();
  const fit = () => {
    renderView(renderer, scene, camera, {
      width: view.clientWidth,
      height: view.clientHeight,
      pixelRatio: sharpness.of(window.devicePixelRatio),
    });
  };
  /** Le décor, une fois là. */
  let decor: Decor | undefined;
  const stage = new SeatedPlay(pieces);
  stage.unhurried = true;
  const playback = new Playback(stage, game);
  /** La partie en direct, tant qu'elle dure, et qui y joue : la lecture ne reprend qu'après. */
  let live: { leader: LiveGame; player: Player } | undefined;

  const status = elementOf('#status', HTMLOutputElement);
  const start = elementOf('#start', HTMLButtonElement);
  const previous = elementOf('#previous', HTMLButtonElement);
  const play = elementOf('#play', HTMLButtonElement);
  const next = elementOf('#next', HTMLButtonElement);
  const speed = elementOf('#speed', HTMLSelectElement);
  const choices = elementOf('#choices', HTMLElement);
  const stop = elementOf('#stop', HTMLButtonElement);
  const notice = elementOf('#notice', HTMLElement);

  const say = (text: string) => {
    notice.textContent = text;
    notice.hidden = text === '';
  };

  const refresh = () => {
    const { ply } = live?.leader ?? playback;
    const move = ply
      ? `${String(ply.number)}${ply.color === 'w' ? '.' : '…'} ${ply.san}`
      : 'Position de départ';
    // Récrit à chaque image, le même texte serait relu par un lecteur d'écran.
    if (status.textContent !== move) status.textContent = move;
    start.disabled = live !== undefined || playback.atStart;
    previous.disabled = start.disabled;
    next.disabled = live !== undefined || playback.atEnd;
    const playing = live ? !live.leader.paused : playback.playing;
    play.setAttribute('aria-label', playing ? 'Pause' : 'Lecture');
    choices.hidden = live !== undefined;
    stop.hidden = live === undefined;
  };

  /**
   * Montre où en est la partie en direct ; vrai si la pendule a changé. Finie, elle passe à la
   * lecture, qui la rejoue comme les autres.
   */
  const followLive = ({ leader, player }: { leader: LiveGame; player: Player }) => {
    const { game, remaining, running, end, moving } = leader;
    if (end && !moving) {
      live = undefined;
      void player.dispose();
      playback.adopt(game);
      say(describeEnd(end));
      if (document.activeElement === stop) play.focus();
    }
    return clock.show(remaining, running);
  };

  // Les images ne se demandent que tant que quelque chose bouge, ou peut se mettre à bouger : le
  // moteur répond quand il veut. Elles ne se dessinent que si quelque chose y a changé ; une fois
  // assis, les joueurs respirent, et tout change toujours.
  let drawing = false;
  let stale: boolean | undefined;
  let last: number | undefined;
  let drawn = 0;
  const steps = new StepClock();
  // Le salon et ses joueurs arrivent ensemble, et se dessinent une fois avant de se montrer. Si l'on
  // joue sans eux, la table nue se montre, et ils y prendront place ; trop longs à venir, c'est la feuille de style qui la montre.
  let awaited = true;
  const unveil = () => {
    elementOf('#waiting', HTMLElement).hidden ||= !awaited;
  };
  const giveUp = () => {
    awaited = false;
    wake();
  };
  const draw = (now: number) => {
    const seconds = Math.min(now - (last ?? now), LONGEST_FRAME) / 1000;
    const playing = live?.leader ?? playback;
    if (playing.moving || camera.turning || stage.busy) stale = true;
    const alive = stage.alive || decor !== undefined;
    if (alive && now - drawn >= BREATHING_FRAME) stale = true;
    const began = performance.now();
    const enough = Math.max(THINKING, 500 * seconds);
    const late = () => performance.now() - began > enough;
    let ready = true;
    // Un pas du jeu à la fois, quelle que soit sa vitesse : la recherche que l'un commence s'étale avant le suivant.
    steps.each(seconds * stage.speed, (step) => {
      const passed = step / stage.speed;
      ready &&= stage.think(late);
      if (ready) {
        playing.advance(passed);
        stage.live(passed);
      } else stage.breathe(passed);
    });
    camera.turn(seconds);
    if (live && followLive(live)) stale = true;
    if (stale) {
      stage.pose();
      decor?.live(Math.min(now - drawn, LONGEST_FRAME) / 1000, camera.position, { w: stage.leanOf('w'), b: stage.leanOf('b') });
      // Changer la taille de l'image la redessine.
      if (decor && last !== undefined && sharpness.after(now - last)) fit();
      else renderer.render(scene, camera);
      drawn = now;
      unveil();
    }
    stale = false;
    refresh();
    drawing = live !== undefined || playback.moving || camera.turning || alive;
    last = drawing ? now : undefined;
    if (drawing) requestAnimationFrame(draw);
  };
  const wake = () => {
    refresh();
    stale = true;
    if (!drawing) requestAnimationFrame(draw);
    drawing = true;
  };

  // Cachée, la page ne reçoit plus d'images, mais une réflexion se compte au temps vrai : la partie en direct se met en
  // pause d'elle-même, pendule comprise, et repart au retour, sauf si on l'avait arrêtée avant de partir.
  let halted: LiveGame | undefined;
  const heedAbsence = () => {
    if (document.hidden) {
      if (!live || live.leader.paused) return;
      halted = live.leader;
      halted.pause();
    } else if (halted) {
      halted.resume();
      halted = undefined;
      wake();
    }
  };
  document.addEventListener('visibilitychange', heedAbsence);

  const onClick = (button: HTMLButtonElement, act: () => void) => {
    button.addEventListener('click', () => {
      act();
      giveUp();
    });
  };

  onClick(start, () => {
    playback.goTo(0);
  });
  onClick(previous, () => {
    playback.previous();
  });
  onClick(play, () => {
    if (live?.leader.paused) live.leader.resume();
    else if (live) live.leader.pause();
    else if (playback.playing) playback.pause();
    else playback.play();
  });
  onClick(stop, () => {
    live?.leader.stop();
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
    stage.speed = playback.speed;
    if (live) live.leader.speed = playback.speed;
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
    say(others ? 'Ce PGN contient plusieurs parties : voici la première.' : '');
    clock.visible = false;
    playback.load(chosen);
    playback.play();
    giveUp();
  });
  void findPlayer().then((startPlayer) => {
    if (!startPlayer) return;
    elementOf('#live-open', HTMLButtonElement).hidden = false;
    connectLivePanel(startPlayer, (player, chosen) => {
      say('');
      clock.visible = true;
      live = { leader: new LiveGame(stage, player, chosen), player };
      setSpeed();
      // Le moteur a pu arriver pendant qu'on regardait ailleurs.
      heedAbsence();
      giveUp();
      // Le bouton qui vient d'ouvrir le volet s'efface : le clavier passe à la commande d'après.
      play.focus();
    });
  });

  void Promise.all([findModel(), findDecor()]).then(([model, found]) => {
    awaited = false;
    decor = found;
    if (decor) {
      enterDecor(scene, decor);
      panel.forgetLights();
    }
    if (model) scene.add(seatPlayers(model, stage, decor));
    if (model || decor) wake();
    else unveil();
  });

  new ResizeObserver(fit).observe(view);
  refresh();
  watchVersion();
}
