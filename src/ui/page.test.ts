// @vitest-environment happy-dom
import { Chess, type Piece, SQUARES, type Square } from 'chess.js';
import { type Camera, DirectionalLight, Group, type Object3D, Vector3 } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import html from '../../index.html?raw';
import { loadPlayerModel } from '../../test/player-model';
import type { ClockBudget } from '../../vendor/shallowred/src/GameClock';
import type { Player, StartPlayer } from '../engine/player';
import { Playback } from '../game/playback';
import { positionOf } from '../game/position';
import specialMoves from '../game/special-moves.pgn?raw';
import { STEP_SECONDS } from '../game/steps';
import { BOARD, squareCenter } from '../scene/board';
import { Body } from '../scene/body';
import { TableCamera } from '../scene/camera';
import { Decor } from '../scene/decor/decor';
import salon from '../scene/decor/salon.json';
import { PieceMesh } from '../scene/pieces';
import { SeatedPlay } from '../scene/seated-play';
import { SETTINGS as PUBLISHED, type Settings } from '../scene/settings';
import SETTINGS from '../scene/settings.test.json';
import { elementOf } from './element';
import { startPage } from './page';

const button = (selector: string) => elementOf(selector, HTMLButtonElement);
const click = (selector: string) => {
  button(selector).click();
};
const status = () => elementOf('#status', HTMLOutputElement).textContent;
const playLabel = () => button('#play').getAttribute('aria-label');
const panel = () => elementOf('#pgn-panel', HTMLElement);

let resized: () => void;
let observed: Element | undefined;

/** Un rendu qui ne dessine rien, et garde ce qu'on lui donne à dessiner. */
function fakeRenderer() {
  return {
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn<(scene: Object3D, camera: Camera) => void>(),
  };
}
let renderer: ReturnType<typeof fakeRenderer>;

/** Les pièces de la dernière image dessinée, relues case par case. */
function seen(): Map<Square, Piece> {
  const [scene] = renderer.render.mock.lastCall ?? [];
  const position = new Map<Square, Piece>();
  for (const mesh of scene?.getObjectByName('pieces')?.children ?? []) {
    const square = SQUARES.find((name) => squareCenter(name).equals(mesh.position));
    if (!square || !(mesh instanceof PieceMesh)) throw new Error('pièce hors de toute case');
    position.set(square, mesh.piece);
  }
  return position;
}

/** La position de chess.js après ce nombre de demi-coups de cette partie. */
function expected(plies: number, pgn = specialMoves) {
  const game = new Chess();
  game.loadPgn(pgn);
  const chess = new Chess();
  for (const san of game.history().slice(0, plies)) chess.move(san);
  return positionOf(chess);
}

/** La vue de la dernière image dessinée. */
function lastView() {
  const [, camera] = renderer.render.mock.lastCall ?? [];
  if (!(camera instanceof TableCamera)) throw new Error('image sans caméra de table');
  return camera.current;
}

/** Tourne la caméra à la souris, d'autant de pixels. */
function drag(x: number, y: number) {
  const view = elementOf('#view', HTMLCanvasElement);
  const send = (type: string, clientX: number, clientY: number) =>
    view.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX, clientY }),
    );
  send('pointerdown', 0, 0);
  send('pointermove', x, y);
  send('pointerup', x, y);
}

/** Écrit cette valeur dans le réglage de ce nom, le premier du panneau qui le porte. */
function tune(name: string, value: number) {
  const row = [...document.querySelectorAll('#settings .lil-controller')].find(
    (element) => element.querySelector('.lil-name')?.textContent === name,
  );
  const field = row?.querySelector('input');
  if (!field) throw new Error(`pas de réglage « ${name} »`);
  field.value = String(value);
  field.dispatchEvent(new Event('input'));
}

/** Recharge la page, avec ces réglages, et ce qui y trouve un moteur et le modèle des joueurs. */
function open(
  settings: Settings = SETTINGS,
  findPlayer?: () => Promise<StartPlayer | undefined>,
  findModel?: () => Promise<Object3D | undefined>,
  findDecor?: () => Promise<Decor | undefined>,
) {
  document.documentElement.innerHTML = html.replace(/<script[^]*<\/script>|<link[^>]*>/g, '');
  const view = elementOf('#view', HTMLCanvasElement);
  vi.spyOn(view, 'clientWidth', 'get').mockReturnValue(640);
  vi.spyOn(view, 'clientHeight', 'get').mockReturnValue(360);
  renderer = fakeRenderer();
  startPage(renderer, specialMoves, settings, findPlayer, findModel, findDecor);
}

/** Laisse la page dessiner jusqu'à ce que rien ne bouge ; rend le temps passé, en secondes. */
function settle(): number {
  const start = performance.now();
  vi.runAllTimers();
  return (performance.now() - start) / 1000;
}

/** Joue le coup suivant, et rend la place des pièces à chaque image, leur sommet et la durée. */
function film(during?: () => void) {
  const images: number[][][] = [];
  renderer.render.mockImplementation((scene) => {
    const pieces = ['pieces', 'aside'].flatMap((name) => scene.getObjectByName(name)?.children ?? []);
    images.push(pieces.map(({ position }) => position.toArray()));
  });
  const start = performance.now();
  click('#next');
  vi.advanceTimersByTime(100);
  during?.();
  settle();
  const highest = Math.max(...images.flat().map(([, y = NaN]) => y));
  return {
    images,
    millimetres: (highest - BOARD.thickness) * 1000,
    seconds: (performance.now() - start) / 1000,
  };
}

function paste(pgn: string) {
  if (panel().hidden) click('#pgn-open');
  elementOf('#pgn-text', HTMLTextAreaElement).value = pgn;
  click('#pgn-read');
}

/** Cache la page pendant ce temps, en secondes, et ce qui s'y passe : l'heure tourne, mais aucune image ne se demande. */
async function leave(seconds: number, meanwhile: () => void = () => undefined) {
  const waiting: FrameRequestCallback[] = [];
  const frames = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((draw) => waiting.push(draw));
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(seconds * 500);
  meanwhile();
  await vi.advanceTimersByTimeAsync(seconds * 500);
  frames.mockRestore();
  hidden.mockRestore();
  document.dispatchEvent(new Event('visibilitychange'));
  for (const draw of waiting) requestAnimationFrame(draw);
}

async function openFile(file: File) {
  const input = elementOf('#pgn-file', HTMLInputElement);
  const files = vi.spyOn(input, 'files', 'get').mockReturnValue([file] as unknown as FileList);
  input.dispatchEvent(new Event('change'));
  files.mockRestore();
  await vi.waitFor(() => {
    if (!panel().hidden) throw new Error('fichier pas encore lu');
  });
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout'],
    // Une partie dure moins de 4 000 images : au-delà, la page dessine sans fin.
    loopLimit: 20_000,
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe(element: Element) {
        observed = element;
      }
    },
  );
  document.documentElement.innerHTML = html.replace(/<script[^]*<\/script>|<link[^>]*>/g, '');
  renderer = fakeRenderer();
  startPage(renderer, specialMoves, SETTINGS);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('dit dans son panneau de quand elle date', () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  document.head.innerHTML += '<meta name="built-at" content="2026-12-29T17:39:12.345Z">';
  startPage(renderer, specialMoves, SETTINGS);

  expect(elementOf('#settings .lil-root #version', HTMLElement).textContent).toBe(
    'Version du 29 déc. 2026, 18:39',
  );
});

describe('les commandes de lecture', () => {
  it('montrent d’abord la position de départ, sans rien dessiner d’inutile', () => {
    settle();

    expect(renderer.render).not.toHaveBeenCalled();
    expect(status()).toBe('Position de départ');
    expect(playLabel()).toBe('Lecture');
    expect(button('#start').disabled).toBe(true);
    expect(button('#previous').disabled).toBe(true);
    expect(button('#next').disabled).toBe(false);
  });

  it('jouent la partie jusqu’au bout, à la position de chess.js', () => {
    click('#play');
    expect(playLabel()).toBe('Pause');
    const seconds = settle();

    expect(seen()).toEqual(expected(20));
    expect(status()).toBe('10… Qxg2#');
    expect(playLabel()).toBe('Lecture');
    expect(button('#start').disabled).toBe(false);
    expect(button('#previous').disabled).toBe(false);
    expect(button('#next').disabled).toBe(true);
    expect(seconds).toBeGreaterThan(15);
    expect(seconds).toBeLessThan(60);
  });

  it('suspendent la partie, puis la reprennent', () => {
    click('#play');
    vi.advanceTimersByTime(300);
    click('#play');
    vi.advanceTimersByTime(100);
    const drawn = renderer.render.mock.calls.length;
    vi.advanceTimersByTime(5000);

    expect(playLabel()).toBe('Lecture');
    expect(status()).toBe('1. e4');
    expect(renderer.render).toHaveBeenCalledTimes(drawn);
    expect(seen).toThrow('pièce hors de toute case');

    click('#play');
    settle();
    expect(seen()).toEqual(expected(20));
  });

  it('avancent et reculent d’un demi-coup, jusqu’à la position de chess.js', () => {
    for (let plies = 1; plies <= 20; plies += 1) {
      click('#next');
      settle();
      expect(seen()).toEqual(expected(plies));
    }
    for (let plies = 19; plies >= 0; plies -= 1) {
      click('#previous');
      settle();
      expect(seen()).toEqual(expected(plies));
    }
    expect(status()).toBe('Position de départ');
  });

  it('écrivent le coup joué, avec son numéro et son camp', () => {
    click('#next');
    settle();
    expect(status()).toBe('1. e4');
    click('#next');
    settle();
    expect(status()).toBe('1… d5');
  });

  it('dessinent une fois par image, même touchées en pleine lecture, et n’écrivent que ce qui change', () => {
    click('#next');
    click('#next');
    vi.advanceTimersToNextFrame();
    vi.advanceTimersToNextFrame();
    expect(renderer.render).toHaveBeenCalledTimes(2);
    expect(status()).toBe('1. e4');
    const text = elementOf('#status', HTMLOutputElement).firstChild;
    click('#play');
    vi.advanceTimersToNextFrame();
    vi.advanceTimersToNextFrame();

    expect(renderer.render).toHaveBeenCalledTimes(4);
    expect(elementOf('#status', HTMLOutputElement).firstChild).toBe(text);
  });

  it('reviennent au début', () => {
    click('#play');
    vi.advanceTimersByTime(5000);
    click('#start');
    settle();

    expect(seen()).toEqual(expected(0));
    expect(button('#start').disabled).toBe(true);
  });

  it('changent la vitesse, même en cours de partie, sans changer la partie', () => {
    const speed = elementOf('#speed', HTMLSelectElement);
    const playAt = (value: string) => {
      speed.value = value;
      speed.dispatchEvent(new Event('change'));
      click('#play');
      return settle();
    };
    const normal = playAt('1');
    const fast = playAt('4');

    expect(seen()).toEqual(expected(20));
    expect(normal / fast).toBeCloseTo(4, 0);
    expect([...speed.options].map(({ value }) => Number(value))).toEqual([0.5, 1, 2, 4]);
    expect(speed.selectedIndex).toBe(3);
  });

  it.each([
    ['se joue', () => { click('#play'); }, 'Pause'],
    ['est en pause', () => { click('#play'); vi.advanceTimersByTime(700); click('#play'); }, 'Lecture'],
  ])('retrouvent la partie qui %s comme on l’a laissée', async (_, before, label) => {
    before();
    vi.advanceTimersByTime(500);
    const place = [status(), playLabel()];
    await leave(3600);
    expect([status(), playLabel()]).toEqual(place);
    expect(place).toEqual(['1. e4', label]);
    vi.advanceTimersByTime(60_000);
    expect(status() === '1. e4').toBe(label === 'Lecture');
  });

  it('reprennent où elles étaient au retour d’une page cachée', () => {
    let draw: FrameRequestCallback = () => undefined;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      draw = callback;
    });
    click('#play');
    draw(1000);
    draw(1016);
    draw(3_600_000);

    expect(status()).toBe('1. e4');
    expect(playLabel()).toBe('Pause');
  });
});

describe('le temps d’une image', () => {
  /** Dessine une image à cette heure, en millisecondes, quand la page en demande une. */
  const atHand = () => {
    let draw: FrameRequestCallback = () => undefined;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      draw = callback;
    });
    return (now: number) => {
      draw(now);
    };
  };
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ne redessine des joueurs qui respirent que trente-deux fois par seconde, à l’image près', () => {
    vi.spyOn(SeatedPlay.prototype, 'alive', 'get').mockReturnValue(true);
    const draw = atHand();
    click('#far');
    const drawnAt = (now: number) => {
      const before = renderer.render.mock.calls.length;
      draw(now);
      return renderer.render.mock.calls.length > before;
    };
    // La caméra a bougé, puis plus rien que les joueurs.
    expect(drawnAt(1000)).toBe(true);
    expect(drawnAt(1016)).toBe(false);
    expect(drawnAt(1031.25)).toBe(true);
    expect(drawnAt(1062)).toBe(false);
    expect(drawnAt(1063)).toBe(true);
  });

  it.each([
    ['courte', 10, 8],
    ['longue', 30, 15],
  ])('laisse une main chercher huit millisecondes, ou la moitié d’une image plus longue : %s', (_, frame, enough) => {
    const late: boolean[] = [];
    const clock = vi.spyOn(performance, 'now').mockReturnValue(5000);
    vi.spyOn(SeatedPlay.prototype, 'think').mockImplementation((isLate) => {
      for (const passed of [0, enough, enough + 0.5]) {
        clock.mockReturnValue(5000 + passed);
        late.push(isLate());
      }
      return true;
    });
    const draw = atHand();
    click('#play');
    draw(1000);
    expect(late).toEqual([]);
    draw(1000 + frame);
    expect(late.slice(0, 3)).toEqual([false, false, true]);
  });
});

describe('le choix d’une partie', () => {
  const pgn = '1. d4 d5 2. c4 dxc4 *';

  it('joue le PGN collé, et ferme le volet', () => {
    paste(pgn);
    expect(panel().hidden).toBe(true);
    expect(playLabel()).toBe('Pause');
    settle();

    expect(seen()).toEqual(expected(4, pgn));
    expect(elementOf('#notice', HTMLElement).hidden).toBe(true);
  });

  it('joue le PGN d’un fichier', async () => {
    click('#pgn-open');
    await openFile(new File([pgn], 'partie.pgn'));
    settle();

    expect(seen()).toEqual(expected(4, pgn));
    expect(elementOf('#pgn-file', HTMLInputElement).value).toBe('');
  });

  it('joue la première de plusieurs parties, et le dit', () => {
    paste(`${pgn}\n\n${specialMoves}`);
    settle();
    expect(seen()).toEqual(expected(4, pgn));
    expect(elementOf('#notice', HTMLElement).hidden).toBe(false);

    paste(pgn);
    expect(elementOf('#notice', HTMLElement).hidden).toBe(true);
  });

  it('laisse la partie en cours quand il refuse un PGN, et dit pourquoi', () => {
    click('#play');
    vi.advanceTimersByTime(3000);
    const before = status();
    paste('1. e4 e5 2. Ke3 *');

    expect(panel().hidden).toBe(false);
    expect(elementOf('#pgn-error', HTMLElement).textContent).toBe('Coup 2 des blancs illégal : « Ke3 ».');
    expect(status()).toBe(before);
    expect(playLabel()).toBe('Pause');
    settle();
    expect(seen()).toEqual(expected(20));
  });
});

describe('la caméra', () => {
  beforeEach(() => {
    open();
    resized();
    settle();
  });

  it('s’ouvre de près', () => {
    expect(lastView().radius).toBeCloseTo(SETTINGS.near.radius, 9);
    expect(lastView().azimuth).toBeCloseTo(SETTINGS.near.azimuth, 9);
  });

  it('se tourne à la main, une image par mouvement et pas plus', () => {
    renderer.render.mockClear();
    drag(90, 0);
    settle();

    expect(renderer.render).toHaveBeenCalledTimes(1);
    expect(lastView().azimuth).toBeCloseTo(SETTINGS.near.azimuth - 90, 6);
  });

  it.each(['near', 'far'] as const)('revient à sa vue par le bouton, d’où qu’on l’ait tournée : %s', (name) => {
    for (const [x, y] of [[90, 0], [-250, 70], [30, -300]] as const) {
      drag(x, y);
      click(`#${name}`);
      settle();
      const { azimuth, elevation, radius } = lastView();

      expect(azimuth).toBeCloseTo(SETTINGS[name].azimuth, 6);
      expect(elevation).toBeCloseTo(SETTINGS[name].elevation, 6);
      expect(radius).toBeCloseTo(SETTINGS[name].radius, 6);
    }
  });
});

describe('les réglages', () => {
  beforeEach(() => {
    open();
    resized();
    settle();
  });

  const key = () => {
    const light = renderer.render.mock.lastCall?.[0].getObjectByName('key-light');
    if (!(light instanceof DirectionalLight)) throw new Error('image sans lumière principale');
    return { intensity: light.intensity, from: light.position.toArray() };
  };

  it('se voient aussitôt', () => {
    tune('Éloignement', 0.9);
    settle();
    expect(lastView().radius).toBeCloseTo(0.9, 9);

    tune('Principale', 5);
    settle();
    expect(key().intensity).toBe(5);
  });

  it('règlent la vitesse des gestes, que multiplie celle des commandes', () => {
    const speed = elementOf('#speed', HTMLSelectElement);
    const play = () => {
      click('#play');
      return settle();
    };
    const normal = play();
    tune('Vitesse des gestes', 2);
    const quick = play();
    speed.value = '2';
    speed.dispatchEvent(new Event('change'));
    const quickest = play();

    expect(normal / quick).toBeCloseTo(2, 0);
    expect(normal / quickest).toBeCloseTo(4, 0);
    expect(seen()).toEqual(expected(20));
  });

  it('font tourner la caméra seule, partie arrêtée, jusqu’à ce qu’on l’arrête', () => {
    tune('Tours par minute', 2);
    vi.advanceTimersByTime(3000);
    const before = lastView().azimuth;
    vi.advanceTimersByTime(3000);
    expect(Math.abs(lastView().azimuth - before)).toBeCloseTo(36, 0);

    tune('Tours par minute', 0);
    settle();
    const drawn = renderer.render.mock.calls.length;
    vi.advanceTimersByTime(1000);
    expect(renderer.render).toHaveBeenCalledTimes(drawn);
  });

  it.each([
    ['de biais', 45],
    ['à la verticale', 200],
  ])('redonnent la même image, copiés puis remis dans le fichier de configuration : %s', async (_, up) => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    tune('Éloignement', 0.55);
    drag(-130, up);
    tune('Principale', 3.4);
    settle();
    const view = lastView();
    // Régler une lumière ne ramène pas la vue où la main l'a prise.
    expect(view.azimuth).toBeCloseTo(SETTINGS.near.azimuth + 130, 6);
    const light = key();
    elementOf('#settings .lil-root > .lil-children > .lil-controller button', HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalledOnce();
    });

    open(JSON.parse(writeText.mock.lastCall?.[0] ?? '') as Settings);
    resized();
    settle();
    const again = lastView();
    for (const name of ['azimuth', 'elevation', 'radius', 'x', 'z'] as const) {
      expect(again[name], name).toBeCloseTo(view[name], 2);
    }
    expect(key()).toEqual(light);
  });

  // Deux coups de pion de même longueur : 1. e4, puis 1… d5.
  it.each([
    ['Hauteur (mm)', 20, 20, 0.56],
    ['Saisie (s)', 1, 8, 1.18],
    ['Vitesse du trajet', 0.5, 8, 0.7],
  ])('changent le geste suivant, jamais celui qui est commencé : %s', (name, value, millimetres, seconds) => {
    const before = film();
    open();
    const begun = film(() => {
      tune(name, value);
    });
    const next = film();

    expect(before.millimetres).toBeCloseTo(8, 1);
    expect(before.seconds).toBeCloseTo(0.53, 1);
    expect(begun).toEqual(before);
    expect(next.millimetres).toBeCloseTo(millimetres, 1);
    expect(next.seconds).toBeCloseTo(seconds, 1);
  });

  it('redonnent le même geste, image par image, copiés puis remis dans le fichier de configuration', () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    tune('Hauteur (mm)', 23);
    tune('Saisie (s)', 0.55);
    tune('Vitesse du trajet', 1.35);
    elementOf('#settings .lil-root > .lil-children > .lil-controller button', HTMLButtonElement).click();
    settle();
    // Jusqu'à la prise en passant.
    const gestures = () => Array.from({ length: 5 }, () => film());
    const tuned = gestures();

    open(JSON.parse(writeText.mock.lastCall?.[0] ?? '') as Settings);
    expect(gestures()).toEqual(tuned);
    open();
    expect(gestures()).not.toEqual(tuned);
  });

  it('sont ceux du fichier de configuration quand la page n’en reçoit pas d’autres', () => {
    document.documentElement.innerHTML = html.replace(/<script[^]*<\/script>|<link[^>]*>/g, '');
    const view = elementOf('#view', HTMLCanvasElement);
    vi.spyOn(view, 'clientWidth', 'get').mockReturnValue(640);
    vi.spyOn(view, 'clientHeight', 'get').mockReturnValue(360);
    startPage(renderer, specialMoves);
    resized();

    expect(lastView().radius).toBeCloseTo(PUBLISHED.near.radius, 9);
    expect(key().intensity).toBe(PUBLISHED.light.key);
  });

  it('font tourner la page dès l’ouverture, s’ils le disent', () => {
    open({ ...SETTINGS, turns: 1 });
    vi.advanceTimersByTime(1000);
    const drawn = renderer.render.mock.calls.length;
    vi.advanceTimersByTime(1000);

    expect(renderer.render.mock.calls.length).toBeGreaterThan(drawn + 30);
  });
});

/** Un moteur qui joue ces coups, puis réfléchit sans fin, et note ce qu'on lui laisse de temps. */
class FakePlayer implements Player {
  readonly budgets: ClockBudget[] = [];
  readonly dispose = vi.fn(() => Promise.resolve());
  /** Donne le coup qu'il cherche encore, ou le fait échouer. */
  answer: (move: string) => void = () => undefined;
  break: (error: Error) => void = () => undefined;

  private readonly moves: string[];

  constructor(moves: string[]) {
    this.moves = [...moves];
  }

  search(_: string, budget: () => ClockBudget): Promise<string> {
    this.budgets.push(budget());
    const move = this.moves.shift();
    if (move !== undefined) return Promise.resolve(move);
    return new Promise((resolve, reject) => {
      this.answer = resolve;
      this.break = reject;
    });
  }
}

describe('le décor', () => {
  const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);
  const waiting = () => !elementOf('#waiting', HTMLElement).hidden;
  const lights = () => [...document.querySelectorAll<HTMLElement>('#settings .lil-title')].find(({ textContent }) => textContent === 'Lumières')?.parentElement?.style.display;

  it('se fait attendre, puis prend la place du sol et des lumières, et vit à trente images par seconde', async () => {
    let arrive: (decor: Decor) => void = () => undefined;
    open(SETTINGS, undefined, undefined, () => new Promise((resolve) => { arrive = resolve; }));
    await pass(1);
    expect(waiting()).toBe(true);
    const decor = new Decor(new Group(), salon);
    const live = vi.spyOn(decor, 'live');
    arrive(decor);
    await pass(2);

    const [scene] = renderer.render.mock.lastCall ?? [];
    expect(waiting()).toBe(false);
    expect(scene?.getObjectByName('decor')).toBe(decor.group);
    expect(scene?.getObjectByName('floor')).toBeUndefined();
    expect(lights()).toBe('none');
    expect(live.mock.calls.length / 2).toBeCloseTo(30, -1);
    const passed = live.mock.calls.slice(1).reduce((sum, [seconds]) => sum + seconds, 0);
    expect(passed).toBeGreaterThan(1.8);
    expect(passed).toBeLessThan(2.1);
  });

  it('ne cache pas une partie qu’on lance avant lui, et la reçoit en chemin', async () => {
    let arrive: (decor: Decor) => void = () => undefined;
    open(SETTINGS, undefined, undefined, () => new Promise((resolve) => { arrive = resolve; }));
    await pass(1);
    click('#play');
    await pass(1);
    expect(waiting()).toBe(false);
    expect(renderer.render.mock.lastCall?.[0].getObjectByName('floor')).toBeDefined();
    const plies = status();
    arrive(new Decor(new Group(), salon));
    await pass(0.1);
    expect(renderer.render.mock.lastCall?.[0].getObjectByName('floor')).toBeUndefined();
    expect([plies, status()]).not.toContain('Position de départ');
  });

  it('laisse la table nue s’il manque, lumières à régler comprises', async () => {
    open(SETTINGS, undefined, undefined, () => Promise.resolve(undefined));
    await pass(1);
    expect(waiting()).toBe(false);
    expect(lights()).not.toBe('none');
    expect(renderer.render).not.toHaveBeenCalled();
    click('#far');
    await pass(0.1);
    expect(renderer.render.mock.lastCall?.[0].getObjectByName('floor')).toBeDefined();
  });

  it('se dessine avec moins de points sur un appareil trop lent', async () => {
    open(SETTINGS, undefined, undefined, () => Promise.resolve(new Decor(new Group(), salon)));
    vi.stubGlobal('devicePixelRatio', 2);
    vi.stubGlobal('requestAnimationFrame', (draw: (now: number) => void) => setTimeout(() => { draw(performance.now()); }, 60));
    await pass(6);
    expect(renderer.setPixelRatio.mock.lastCall?.[0]).toBeLessThan(2);
  });
});

describe('les joueurs', () => {
  const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);
  const scene = () => renderer.render.mock.lastCall?.[0];
  const headOf = (seat: string) =>
    scene()?.getObjectByName(seat)?.getObjectByName('DEF-head')?.getWorldPosition(new Vector3()) ?? new Vector3(NaN);
  /** Où est une main de ce joueur, la droite sinon, dans la dernière image. */
  const handOf = (seat: string, side = 'R') =>
    scene()?.getObjectByName(seat)?.getObjectByName(`DEF-hand${side}`)?.getWorldPosition(new Vector3()) ?? new Vector3(NaN);
  const sitDown = async (findPlayer?: () => Promise<StartPlayer | undefined>) => {
    const model = await loadPlayerModel();
    open(SETTINGS, findPlayer, () => Promise.resolve(model));
    await pass(0.1);
  };

  it('ne sont pas là tant que leur modèle manque, et la page ne dessine rien d’inutile', async () => {
    open(SETTINGS, undefined, () => Promise.resolve(undefined));
    await pass(1);
    expect(renderer.render).not.toHaveBeenCalled();
    click('#next');
    settle();
    expect(scene()?.getObjectByName('players')).toBeUndefined();
    expect(seen()).toEqual(expected(1));
  });

  it('s’assoient dès qu’il arrive, et respirent, partie arrêtée comprise', async () => {
    await sitDown();
    expect(scene()?.getObjectByName('players')?.children).toHaveLength(2);
    const [before, images] = [headOf('white-seat'), renderer.render.mock.calls.length];
    await pass(1.5);

    expect(headOf('white-seat').y).toBeGreaterThan(before.y + 0.002);
    // Trente images par seconde : ils ne font que respirer.
    expect((renderer.render.mock.calls.length - images) / 1.5).toBeCloseTo(30, -1);
    expect(playLabel()).toBe('Lecture');

    // Une main qui bouge en veut autant que le navigateur en donne, son retour compris.
    click('#next');
    renderer.render.mockClear();
    await pass(1.5);
    expect(renderer.render.mock.calls.length).toBeGreaterThan(85);
  });

  it('jouent la partie à la main, à la vitesse choisie, et la page suit chess.js', async () => {
    await sitDown();
    const rest = handOf('white-seat');
    click('#next');
    await pass(0.8);
    const reaching = handOf('white-seat').distanceTo(rest);
    await pass(3);

    expect(reaching).toBeGreaterThan(0.15);
    expect(seen()).toEqual(expected(1));
    expect(handOf('white-seat').distanceTo(rest)).toBeLessThan(0.01);

    const speed = elementOf('#speed', HTMLSelectElement);
    speed.value = '4';
    speed.dispatchEvent(new Event('change'));
    click('#next');
    await pass(1);
    // Quatre fois plus vite, le coup est joué et la main est déjà rentrée.
    expect(seen()).toEqual(expected(2));
    expect(handOf('black-seat').distanceTo(new Vector3(-rest.x, rest.y, -rest.z))).toBeLessThan(0.02);
  });

  /** Le plus grand saut d'une main entre deux images, tant que `act` dure. */
  const jumpDuring = async (act: () => Promise<void>) => {
    const hands = () => ['white-seat', 'black-seat'].flatMap((seat) => ['L', 'R'].map((side) => handOf(seat, side)));
    let [before, furthest] = [hands(), 0];
    renderer.render.mockImplementation(() => {
      const now = hands();
      furthest = Math.max(furthest, ...now.map((at, index) => at.distanceTo(before[index] ?? at)));
      before = now;
    });
    await act();
    return furthest;
  };

  it('ne sautent pas quand on demande le coup suivant, même au milieu d’un autre', async () => {
    await sitDown();
    // Le temps que les mains gauches aient quitté leur place du départ.
    await pass(9);
    const jump = await jumpDuring(async () => {
      click('#next');
      await pass(5);
      click('#next');
      await pass(0.9);
      click('#next');
      await pass(2);
    });

    expect(seen()).toEqual(expected(3));
    // Une main va à un mètre et demi par seconde au plus : deux ou trois centimètres par image.
    expect(jump).toBeGreaterThan(0.005);
    expect(jump).toBeLessThan(0.05);
  });

  it('ne sautent pas non plus quand une partie en direct finit et passe à la lecture', async () => {
    const player = new FakePlayer(['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    await sitDown(() => Promise.resolve(() => Promise.resolve(player)));
    click('#live-open');
    click('#live-start');
    await pass(0.5);
    const jump = await jumpDuring(async () => {
      await pass(12);
    });

    expect(player.dispose).toHaveBeenCalled();
    expect(jump).toBeGreaterThan(0.005);
    expect(jump).toBeLessThan(0.05);
  });

  it('avancent pas à pas avec la partie, chacun son tour : ce qu’on voit ne dépend pas de la cadence des images', async () => {
    await sitDown();
    const advance = vi.spyOn(Playback.prototype, 'advance');
    const live = vi.spyOn(SeatedPlay.prototype, 'live');
    click('#next');
    await pass(1);
    const steps = [...advance.mock.calls, ...live.mock.calls].map(([seconds]) => seconds);
    const [played, lived] = [advance, live].map(({ mock }) => mock.invocationCallOrder);
    vi.restoreAllMocks();

    expect(played?.length).toBeCloseTo(1 / STEP_SECONDS, -1);
    expect(new Set(steps)).toEqual(new Set([STEP_SECONDS]));
    expect(lived).toEqual(played?.map((order) => order + 1));
  });

  it('n’arrêtent pas non plus l’image quand la partie va quatre fois plus vite, prises comprises', async () => {
    await sitDown();
    const speed = elementOf('#speed', HTMLSelectElement);
    speed.value = '4';
    speed.dispatchEvent(new Event('change'));
    const attempt = vi.spyOn(Body.prototype, 'attempt');
    let [most, late] = [0, 0];
    renderer.render.mockImplementation(() => {
      most = Math.max(most, attempt.mock.calls.length);
      attempt.mockClear();
    });
    // Le même processeur lent.
    const now = performance.now.bind(performance);
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now() + (late += 3));
    click('#play');
    await pass(25);
    click('#play');
    clock.mockRestore();
    attempt.mockRestore();

    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThan(25);
    expect(renderer.render.mock.calls.length).toBeGreaterThan(1000);
    expect(elementOf('#status', HTMLOutputElement).textContent).not.toBe('Position de départ');
  });

  it('cherchent leur chemin sans arrêter l’image : le geste attend, et ils respirent', async () => {
    await sitDown();
    const rest = handOf('white-seat');
    const before = headOf('white-seat');
    const attempt = vi.spyOn(Body.prototype, 'attempt');
    const tries: number[] = [];
    renderer.render.mockImplementation(() => {
      tries.push(attempt.mock.calls.length);
      attempt.mockClear();
    });
    // Un processeur lent : chaque fois que la page demande l'heure, trois millisecondes sont passées.
    let late = 0;
    const now = performance.now.bind(performance);
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now() + (late += 3));
    click('#next');
    await pass(0.25);
    const [reached, breathed] = [handOf('white-seat').distanceTo(rest), headOf('white-seat').distanceTo(before)];
    const drawn = tries.length;
    await pass(12);
    clock.mockRestore();
    attempt.mockRestore();

    expect(reached).toBeLessThan(0.001);
    expect(breathed).toBeGreaterThan(0.0002);
    // Quelques essais par image, au lieu de centaines, et la pose des deux corps.
    expect(Math.max(...tries.slice(1))).toBeLessThan(25);
    expect(drawn).toBeGreaterThan(12);
    expect(seen()).toEqual(expected(1));
  });

  it('jouent aussi la partie en direct', async () => {
    const player = new FakePlayer(['e2e4']);
    await sitDown(() => Promise.resolve(() => Promise.resolve(player)));
    click('#live-open');
    click('#live-start');
    await pass(0);
    // Le premier coup part à l'image d'après : la main est encore presque au repos.
    const rest = handOf('white-seat');
    await pass(1.1);

    expect(handOf('white-seat').distanceTo(rest)).toBeGreaterThan(0.08);
    await pass(2);
    expect(seen()).toEqual(positionOf(new Chess('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')));
  });
});

describe('la partie en direct', () => {
  const FOOLS_MATE = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];
  const notice = () => elementOf('#notice', HTMLElement);
  const shown = (selector: string) => !elementOf(selector, HTMLElement).hidden;
  const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);
  const clock = () => renderer.render.mock.lastCall?.[0].getObjectByName('clock');
  const select = (selector: string, value: string) => {
    const field = elementOf(selector, HTMLSelectElement);
    field.value = value;
    field.dispatchEvent(new Event('change'));
  };

  /** Ouvre la page avec un moteur qui joue ces coups, et lance une partie. */
  async function launch(moves: string[], { control = '60000 0', gestures = 'stops', before = () => {} } = {}) {
    const player = new FakePlayer(moves);
    open(SETTINGS, () => Promise.resolve(() => Promise.resolve(player)));
    await pass(0);
    before();
    click('#live-open');
    select('#live-control', control);
    select('#live-clock', gestures);
    click('#live-start');
    await pass(0);
    return player;
  }

  it('n’est proposée que si la page a un moteur', async () => {
    open(SETTINGS, () => Promise.resolve(undefined));
    await pass(0);
    expect(shown('#live-open')).toBe(false);
    open();
    await pass(0);
    resized();
    expect([shown('#live-open'), clock()?.visible]).toEqual([false, false]);

    await launch([]);
    expect(shown('#live-panel')).toBe(false);
    click('#stop');
    await pass(0.1);
    expect(shown('#live-open')).toBe(true);
  });

  it('prend la place de la lecture : ses commandes, et la pendule sur la table', async () => {
    await launch([], {
      before: () => {
        paste(`${specialMoves}\n\n1. d4 *`);
        vi.advanceTimersByTime(2000);
      },
    });
    await pass(0.1);

    expect([shown('#choices'), shown('#stop'), shown('#notice')]).toEqual([false, true, false]);
    for (const name of ['#start', '#previous', '#next']) expect(button(name).disabled).toBe(true);
    expect([status(), playLabel()]).toEqual(['Position de départ', 'Pause']);
    expect(document.activeElement).toBe(button('#play'));
    expect(clock()?.visible).toBe(true);
    await pass(5);
    expect(seen()).toEqual(expected(0));
  });

  it.each([
    ['stops', '180000 2000', 180_000, 2000],
    ['runs', '60000 0', 60_000, 0],
  ])('suit les choix du volet jusqu’à la pendule : %s, %s', async (gestures, control, initial, increment) => {
    const player = await launch(FOOLS_MATE.slice(0, 2), { control, gestures });
    await pass(3);
    const [white, black, again] = player.budgets;

    expect(white).toEqual({ wtime: initial, btime: initial, winc: increment, binc: increment });
    // Le geste des blancs dure une demi-seconde, que la pendule compte ou non ; la réflexion, rien.
    const spent = initial + increment - (black?.wtime ?? NaN);
    if (gestures === 'stops') expect(spent).toBe(0);
    else expect(spent).toBeGreaterThan(400);
    expect(spent).toBeLessThan(700);
    expect(again?.wtime).toBe(black?.wtime);
  });

  it('va jusqu’au mat, le dit, et se rejoue ensuite comme les autres', async () => {
    const player = await launch(FOOLS_MATE);
    await pass(1.5);
    expect(notice().hidden).toBe(true);
    await pass(5);

    const pgn = '1. f3 e5 2. g4 Qh4# 0-1';
    expect(notice().textContent).toBe('Échec et mat : les noirs gagnent.');
    expect([shown('#notice'), shown('#choices'), shown('#stop')]).toEqual([true, true, false]);
    expect([status(), playLabel(), seen()]).toEqual(['2… Qh4#', 'Lecture', expected(4, pgn)]);
    expect(player.dispose).toHaveBeenCalledOnce();
    const drawn = renderer.render.mock.calls.length;
    settle();
    expect(renderer.render).toHaveBeenCalledTimes(drawn);

    click('#previous');
    settle();
    expect([status(), seen(), clock()?.visible]).toEqual(['2. g4', expected(3, pgn), true]);
    click('#start');
    click('#play');
    settle();
    expect(seen()).toEqual(expected(4, pgn));

    paste('1. d4 *');
    settle();
    expect([notice().hidden, clock()?.visible]).toEqual([true, false]);
  });

  it('se suspend et reprend par le bouton de lecture', async () => {
    await launch(FOOLS_MATE);
    await pass(0.2);
    click('#play');
    await pass(0.1);
    const drawn = renderer.render.mock.calls.length;
    await pass(30);
    expect([playLabel(), status()]).toEqual(['Lecture', '1. f3']);
    expect(renderer.render).toHaveBeenCalledTimes(drawn);
    expect(seen).toThrow('pièce hors de toute case');

    click('#play');
    expect(playLabel()).toBe('Pause');
    await pass(5);
    expect(status()).toBe('2… Qh4#');
  });

  it('s’arrête avec la page qu’on cache pendant une réflexion, et repart seule au retour', async () => {
    const player = await launch(FOOLS_MATE.slice(0, 1));
    await pass(2);
    await leave(3600);
    expect([playLabel(), status(), shown('#notice')]).toEqual(['Pause', '1. f3', false]);
    await pass(1);
    player.answer('e7e5');
    await pass(2);

    expect(status()).toBe('1… e5');
    // Les noirs ont réfléchi deux ou trois secondes devant nous : l'heure passée ailleurs ne compte pas.
    expect(player.budgets.at(-1)?.btime).toBeGreaterThan(57_000);
    expect(player.budgets.at(-1)?.btime).toBeLessThan(59_000);
    expect(player.budgets.at(-1)?.wtime).toBe(60_000);
  });

  it('joue au retour le coup trouvé pendant qu’on était parti', async () => {
    const player = await launch(FOOLS_MATE.slice(0, 1));
    await pass(2);
    await leave(3600, () => {
      player.answer('e7e5');
    });
    expect(status()).toBe('1… e5');
    await pass(2);
    expect(seen()).toEqual(expected(2, '1. f3 e5 *'));
    expect(player.budgets.at(-1)?.btime).toBeGreaterThan(57_000);
  });

  it('s’arrête de même au milieu d’un geste, même si la pendule y tourne', async () => {
    const budgets = async (away: number) => {
      const player = await launch(FOOLS_MATE, { gestures: 'runs' });
      await pass(0.2);
      if (away > 0) await leave(away);
      await pass(8);
      expect(status()).toBe('2… Qh4#');
      return player.budgets.flatMap(({ wtime, btime }) => [wtime, btime]);
    };
    const [stayed, left] = [await budgets(0), await budgets(3600)];
    expect(left.length).toBe(stayed.length);
    // À une image ou deux près.
    left.forEach((time, index) => {
      expect(Math.abs(time - (stayed[index] ?? NaN))).toBeLessThan(150);
    });
  });

  it('reste en pause au retour si on l’avait mise en pause avant de partir', async () => {
    const player = await launch(FOOLS_MATE.slice(0, 1));
    await pass(2);
    click('#play');
    await leave(3600);
    await pass(30);
    expect([playLabel(), status()]).toEqual(['Lecture', '1. f3']);
    click('#play');
    player.answer('e7e5');
    await pass(2);
    expect(player.budgets.at(-1)?.btime).toBeGreaterThan(58_000);
  });

  it('attend qu’on revienne si le moteur arrive pendant qu’on est ailleurs', async () => {
    const player = new FakePlayer([]);
    let arrive: (player: Player) => void = () => undefined;
    open(SETTINGS, () => Promise.resolve(() => new Promise<Player>((resolve) => { arrive = resolve; })));
    await pass(0);
    click('#live-open');
    select('#live-control', '60000 0');
    click('#live-start');
    await leave(3600, () => {
      arrive(player);
    });
    await pass(1);
    expect([playLabel(), shown('#notice')]).toEqual(['Pause', false]);
    player.answer('e2e4');
    await pass(2);
    expect(status()).toBe('1. e4');
    expect(player.budgets.at(-1)?.wtime).toBeGreaterThan(58_000);
  });

  it('va à la vitesse des commandes, choisie avant ou pendant', async () => {
    /** Le temps que prennent les quatre coups, en secondes. */
    const last = async () => {
      const start = performance.now();
      while (!shown('#notice')) await pass(0.05);
      return (performance.now() - start) / 1000;
    };
    await launch(FOOLS_MATE);
    const normal = await last();
    await launch(FOOLS_MATE, { before: () => { select('#speed', '4'); } });
    const chosenBefore = await last();
    await launch(FOOLS_MATE);
    select('#speed', '4');
    const chosenDuring = await last();

    expect(normal / chosenBefore).toBeGreaterThan(3);
    expect(chosenDuring).toBeCloseTo(chosenBefore, 1);
  });

  it('s’arrête à la demande, la pièce en l’air posée, et rend le clavier', async () => {
    const player = await launch(FOOLS_MATE);
    await pass(0.2);
    button('#stop').focus();
    click('#stop');
    expect(shown('#stop')).toBe(true);
    await pass(1);

    expect(notice().textContent).toBe('Partie arrêtée.');
    expect(seen()).toEqual(expected(1, '1. f3 *'));
    expect(document.activeElement).toBe(button('#play'));
    expect([player.budgets.length, player.dispose.mock.calls.length]).toEqual([1, 1]);
    // Un second toucher, arrivé quand tout est fini.
    click('#stop');
    settle();
    expect(notice().textContent).toBe('Partie arrêtée.');
  });

  it('laisse le clavier où il est quand elle finit seule', async () => {
    await launch(FOOLS_MATE);
    elementOf('#speed', HTMLSelectElement).focus();
    await pass(5);
    expect(shown('#notice')).toBe(true);
    expect(document.activeElement).toBe(elementOf('#speed', HTMLSelectElement));
  });

  it('ne dessine, pendant une réflexion, que lorsque la pendule change', async () => {
    const player = await launch(FOOLS_MATE.slice(0, 1));
    await pass(2);
    renderer.render.mockClear();
    await pass(10);
    expect(renderer.render.mock.calls.length).toBeGreaterThanOrEqual(9);
    expect(renderer.render.mock.calls.length).toBeLessThanOrEqual(11);

    player.answer('e7e5');
    await pass(1);
    expect(renderer.render.mock.calls.length).toBeGreaterThan(30);
    expect(seen()).toEqual(expected(2, '1. f3 e5 *'));
  });

  it('dit une panne du moteur, même pendant la pause', async () => {
    const player = await launch(FOOLS_MATE.slice(0, 1));
    await pass(2);
    click('#play');
    await pass(2);
    player.break(new Error('Le moteur s’est arrêté.'));
    await pass(0.1);

    expect(notice().textContent).toBe('Partie interrompue. Le moteur s’est arrêté.');
    expect([playLabel(), shown('#choices')]).toEqual(['Lecture', true]);
    expect(player.dispose).toHaveBeenCalledOnce();
  });
});

it('dessine la scène à la taille du canvas, et la redessine quand il change', () => {
  const view = elementOf('#view', HTMLCanvasElement);
  vi.spyOn(view, 'clientWidth', 'get').mockReturnValue(640);
  vi.spyOn(view, 'clientHeight', 'get').mockReturnValue(360);
  resized();

  expect(observed).toBe(view);
  expect(renderer.setSize).toHaveBeenCalledExactlyOnceWith(640, 360, false);
  expect(renderer.setPixelRatio).toHaveBeenCalledExactlyOnceWith(window.devicePixelRatio);
  expect(seen()).toEqual(expected(0));
});
