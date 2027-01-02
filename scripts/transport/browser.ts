// La page construite est-elle isolée dans un vrai navigateur, et le moteur y répond-il ?
// `npm run check:browser`, après `npm run engine`.
//
// Elle est servie comme par GitHub Pages, avec `/chess/`, la page du moteur, sur la même origine.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import type { Page } from 'playwright-core';
import { launchChromium } from '../chromium.ts';
import type { PlayMove } from './browser-entry.ts';
import { type Body, serveSite } from './site.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

/** Les modules demandés au serveur depuis le début de l'essai en cours. */
let modules: string[] = [];
let newerOnline = false;
let threadsMissing = false;
const NEWER = '2999-01-01T00:00:00.000Z';

function alter(url: string, body: Body): Body {
  // Sans carte graphique, dessiner les joueurs et le salon ralentit tout dix fois, et cet essai ne les regarde pas :
  // `game.ts` joue avec eux.
  if (url.endsWith('.glb') || url.endsWith('.bin')) return undefined;
  if (url.endsWith('.wasm')) modules.push(url.slice(url.lastIndexOf('/') + 1));
  if (url === '/chess/')
    return `<!doctype html><script>${readFileSync(path('../../vendor/shallowred/pages/register-coi-sw.js'), 'utf8')}</script>`;
  if (url === '/chess/coi-sw.js') return readFileSync(path('../../vendor/shallowred/pages/coi-sw.js'));
  if (threadsMissing && url.includes('/threadWorker-')) return undefined;
  if (url === '/3D-chess/' && newerOnline)
    return body?.toString().replace(/(name="built-at" content=")[^"]*/, `$1${NEWER}`);
  return body;
}

const { home, origin, scripts, close } = await serveSite([path('./browser-entry.ts')], alter);
const entry = scripts.get('browser-entry') ?? '';

// Un moteur qui n'aboutit jamais ne doit pas retenir la CI.
setTimeout(() => {
  throw new Error('L’essai n’a pas abouti en deux minutes.');
}, 120_000).unref();

const browser = await launchChromium();

// Sans attendre la fin du chargement : la page se recharge peut-être avant.
const open = (page: Page, url: string) => page.goto(url, { waitUntil: 'commit' });
const isolated = (page: Page) => page.waitForFunction(() => crossOriginIsolated);
const builtAt = (page: Page) => page.locator('meta[name="built-at"]').getAttribute('content');

async function playsMove(page: Page, route: string, expected: string[]) {
  assert.deepEqual(modules, [], 'un module téléchargé avant toute connexion');
  const played = await page.evaluate(async (script) => {
    await (import(script) as Promise<unknown>);
    return (window as unknown as { playMove: PlayMove }).playMove();
  }, home + entry);
  const game = new Chess();
  game.move('e4');
  assert.ok(
    game.moves({ verbose: true }).some(({ lan }) => lan === played.move),
    `coup illégal : ${played.move}`,
  );
  assert.equal(played.route, route);
  assert.deepEqual(modules, expected);
  modules = [];
}

try {
  const visitor = await browser.newContext();
  const first = await visitor.newPage();
  let visits = 0;
  first.on('framenavigated', () => visits++);
  await open(first, home);
  await isolated(first);
  await playsMove(first, 'threads', ['shallowred-threads.wasm']);
  assert.equal(visits, 2);
  console.log('Première visite : une recharge, puis un coup légal par le moteur à fils.');

  newerOnline = true;
  const again = await visitor.newPage();
  await open(again, home);
  assert.notEqual(await builtAt(again), NEWER, 'la page devait venir du cache');
  await again.locator('#update').waitFor();
  await again.locator('#reload').click();
  await again.waitForFunction(
    (newer) => document.querySelector<HTMLMetaElement>('meta[name="built-at"]')?.content === newer,
    NEWER,
  );
  await isolated(again);
  console.log('Page gardée en cache : elle annonce la version plus récente, et la recharge.');
  newerOnline = false;

  const neighbour = await (await browser.newContext()).newPage();
  await open(neighbour, `${origin}/chess/`);
  await isolated(neighbour);
  await open(neighbour, home);
  await isolated(neighbour);
  console.log('Ouverte après la page du moteur, dans le même onglet : isolée aussi.');

  const refusing = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
  await refusing.goto(home);
  assert.equal(await refusing.evaluate(() => crossOriginIsolated), false);
  await playsMove(refusing, 'single', ['shallowred-simd.wasm']);
  console.log('Sans service worker : pas d’isolation, et un coup légal par le moteur à un fil.');

  threadsMissing = true;
  const partial = await (await browser.newContext()).newPage();
  await open(partial, home);
  await isolated(partial);
  await playsMove(partial, 'single', ['shallowred-threads.wasm', 'shallowred-simd.wasm']);
  console.log('Isolée, mais un fil du moteur ne se charge pas : un coup légal par le moteur à un fil.');
} finally {
  await browser.close();
  close();
}
