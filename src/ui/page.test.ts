// @vitest-environment happy-dom
import { Chess, type Piece, SQUARES, type Square } from 'chess.js';
import { type Camera, DirectionalLight, type Object3D } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import html from '../../index.html?raw';
import { positionOf } from '../game/position';
import specialMoves from '../game/special-moves.pgn?raw';
import { BOARD, squareCenter } from '../scene/board';
import { TableCamera } from '../scene/camera';
import { PieceMesh } from '../scene/pieces';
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

/** Recharge la page, avec ces réglages. */
function open(settings: Settings = SETTINGS) {
  document.documentElement.innerHTML = html.replace(/<script[^]*<\/script>|<link[^>]*>/g, '');
  const view = elementOf('#view', HTMLCanvasElement);
  vi.spyOn(view, 'clientWidth', 'get').mockReturnValue(640);
  vi.spyOn(view, 'clientHeight', 'get').mockReturnValue(360);
  renderer = fakeRenderer();
  startPage(renderer, specialMoves, settings);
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
