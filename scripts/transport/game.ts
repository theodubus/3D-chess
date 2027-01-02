// Une partie en direct va-t-elle jusqu'au mat, au pat ou à la nulle dans la page construite, sans que la scène,
// chess.js et le moteur se séparent ? Par le moteur à fils, puis par le repli : `npm run check:game`, après
// `npm run engine`.
//
// Rien n'est changé à la page : on y clique comme un visiteur. Elle est écoutée de dehors, à chaque
// coup que rend le moteur ; le précédent est alors posé, puisqu'il ne cherche qu'ensuite.
import assert from 'node:assert/strict';
import { Chess, SQUARES } from 'chess.js';
import type { Browser, BrowserContextOptions, Page } from 'playwright-core';
import type { Object3D, Vector3Like } from 'three';
import { squareCenter } from '../../src/scene/board.ts';
import { launchChromium } from '../chromium.ts';
import { serveSite } from './site.ts';

/**
 * Quinze secondes, et une et demie par coup : une cadence que la page n'offre pas, pour finir vite. Le moteur prend au plus
 * la moitié de ce qui lui reste, et la page, sans carte graphique, un à trois dixièmes de seconde de plus. Il ne perd donc
 * pas au temps tant que ce surplus tient deux fois dans ce que rend un coup : à six dixièmes, il n'y tenait plus toujours.
 * Le premier coup coûte bien plus, le temps que la page se mette en route : jusqu'à cinq secondes et demie sur une machine
 * lente, et cinq au départ n'y suffisaient pas.
 */
const QUICK = '15000 1500';

/** Ce que la page montrait à un instant : les pièces, écrites comme dans une FEN, et le dernier coup. */
interface Shown {
  pieces: string;
  status: string;
}
interface Watch {
  /** Chaque coup rendu par le moteur, et ce que la page montrait en le recevant. */
  moves: ({ move: string } & Shown)[];
  /** Les Workers que la page a démarrés, par leur fichier. */
  workers: string[];
  look: () => Shown;
}
type Watched = Window & { watch: Watch };

/** Où se pose une pièce, case par case, dans l'ordre d'une FEN : de a8 à h1. */
const CENTERS = SQUARES.map((square) => {
  const { x, y, z } = squareCenter(square);
  return { x, y, z };
});

/** Passe dans la page avant ses propres scripts ; `centers`, où se pose une pièce, case par case. */
function listen(centers: readonly Vector3Like[]) {
  let scene: Object3D | undefined;
  const watch: Watch = {
    moves: [],
    workers: [],
    look: () => {
      const pieces = scene?.getObjectByName('pieces')?.children ?? [];
      const ranks = [0, 1, 2, 3, 4, 5, 6, 7].map((rank) =>
        centers.slice(8 * rank, 8 * (rank + 1)).map((center) => {
          const here = pieces.filter((piece) => piece.position.distanceTo(center) < 0.001);
          const letters = here.map((mesh) => {
            const { color, type } = (mesh as unknown as { piece: { color: string; type: string } }).piece;
            return color === 'w' ? type.toUpperCase() : type;
          });
          return letters.join('+') || ' ';
        }),
      );
      const written = ranks.map((rank) => rank.join('').replace(/ +/g, (empty) => String(empty.length)));
      const seated = ranks.flat().filter((letters) => letters !== ' ').length;
      return {
        pieces: seated === pieces.length ? written.join('/') : `${written.join('/')}, et une pièce hors de toute case`,
        status: document.querySelector('#status')?.textContent ?? '',
      };
    },
  };

  // three.js annonce ici chaque scène, pour l'outil qui l'inspecte.
  const devtools = new EventTarget();
  devtools.addEventListener('observe', (event) => {
    const { detail } = event as CustomEvent<Object3D & { isScene?: boolean }>;
    // La première est celle du jeu ; le salon en monte une autre, le temps de photographier sa pièce.
    if (detail.isScene) scene ??= detail;
  });
  class ListenedWorker extends Worker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      watch.workers.push(String(url));
      this.addEventListener('message', ({ data }: MessageEvent<{ line?: string }>) => {
        const move = /^bestmove (\S+)/.exec(data.line ?? '')?.[1];
        if (move) watch.moves.push({ move, ...watch.look() });
      });
    }
  }
  Object.assign(window, { watch, __THREE_DEVTOOLS__: devtools, Worker: ListenedWorker });
}

/** Ce que chess.js attend de la page après ces coups. */
function expected(chess: Chess): Shown {
  const last = chess.history({ verbose: true }).at(-1);
  const number = last ? new Chess(last.before).moveNumber() : 0;
  return {
    pieces: chess.fen().split(' ')[0] ?? '',
    status: last ? `${String(number)}${last.color === 'w' ? '.' : '…'} ${last.san}` : 'Position de départ',
  };
}

/** Comment la page doit annoncer cette fin ; rien si la partie n'est pas finie. */
function ending(chess: Chess): string | undefined {
  if (chess.isCheckmate()) return `Échec et mat : les ${chess.turn() === 'w' ? 'noirs' : 'blancs'} gagnent.`;
  if (chess.isStalemate()) return 'Pat : partie nulle.';
  if (chess.isInsufficientMaterial()) return 'Plus assez de pièces pour mater : partie nulle.';
  if (chess.isThreefoldRepetition()) return 'Même position pour la troisième fois : partie nulle.';
  if (chess.isDrawByFiftyMoves()) return 'Cinquante coups sans prise ni coup de pion : partie nulle.';
  return undefined;
}

async function start(page: Page, home: string) {
  await page.addInitScript(listen, CENTERS);
  await page.goto(home, { waitUntil: 'commit' });
  // Sans carte graphique, le salon fige la page plusieurs secondes en arrivant, et la pendule d'une partie déjà lancée tourne.
  await page.locator('#waiting[hidden]').waitFor({ state: 'attached', timeout: 120_000 });
  await page.locator('#live-open').click();
  // La page lit la cadence et la vitesse dans la valeur du choix : on y écrit plus court et plus vite.
  await page.locator('#live-control').evaluate((field: HTMLSelectElement, quick) => {
    if (field.selectedOptions[0]) field.selectedOptions[0].value = quick;
  }, QUICK);
  await page.locator('#speed').evaluate((field: HTMLSelectElement) => {
    if (field.selectedOptions[0]) field.selectedOptions[0].value = '40';
    field.dispatchEvent(new Event('change'));
  });
  await page.locator('#live-start').click();
}

async function playsGame(browser: Browser, home: string, worker: string, options: BrowserContextOptions) {
  // Sans carte graphique, une image prend du temps au moteur, et sa pendule tourne : petite, et d'un point sur seize, elle
  // lui en prend moins.
  const context = await browser.newContext({ viewport: { width: 320, height: 480 }, deviceScaleFactor: 0.25, ...options });
  const page = await context.newPage();
  let error: Error | undefined;
  const broken = new Promise<void>((resolve) => {
    page.once('pageerror', (thrown) => {
      error = thrown;
      resolve();
    });
  });
  const began = Date.now();
  await start(page, home);
  const notice = page.locator('#notice');
  // Une page qui casse ne finira pas sa partie : ce qu'elle montrait dit déjà où. Une nulle vient parfois tard : la plus
  // longue vue ici, 425 demi-coups, prendrait près de douze minutes.
  await Promise.race([notice.waitFor({ timeout: 1_200_000 }), broken]);

  const { moves, workers, last } = await page.evaluate(() => {
    const { watch } = window as unknown as Watched;
    return { moves: watch.moves, workers: watch.workers, last: watch.look() };
  });
  assert.ok(workers.length > 0 && workers.every((url) => url.includes(`/${worker}-`)), workers.join(' '));
  const chess = new Chess();
  for (const { move, ...shown } of moves) {
    assert.deepEqual(shown, expected(chess), `avant ${move}, demi-coup ${String(chess.history().length + 1)}`);
    chess.move(move);
  }
  assert.ifError(error);
  const said = (await notice.textContent()) ?? '';
  const seconds = Math.round((Date.now() - began) / 1000);
  const played = `${worker} : ${String(chess.history().length)} demi-coups en ${String(seconds)} s. ${said}`;
  // Une partie finie à la pendule n'a rien dit de la suite : ni du milieu, ni de la fin.
  assert.ok(!said.startsWith('Temps écoulé'), played);
  assert.deepEqual(last, expected(chess), 'à la fin');
  const end = ending(chess);
  assert.ok(end !== undefined && said.startsWith(end), `${played} — ${chess.fen()}`);
  await context.close();
  console.log(played);
}

const site = await serveSite();
const browser = await launchChromium();
try {
  // L'une après l'autre : ensemble, elles se disputaient le processeur, et deux sur trois finissaient à la pendule.
  await playsGame(browser, site.home, 'threadWorker', {});
  // Sans service worker, la page n'est pas isolée : le moteur n'y a qu'un fil.
  await playsGame(browser, site.home, 'worker', { serviceWorkers: 'block' });
} finally {
  await browser.close();
  site.close();
}
