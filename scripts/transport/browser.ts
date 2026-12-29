// La page construite est-elle isolée dans un vrai navigateur, et le moteur y répond-il ?
// `npm run check:browser`, après `npm run engine`.
//
// Elle est servie comme par GitHub Pages : sous `/3D-chess/`, sans en-têtes COOP ni COEP, à garder
// dix minutes, avec `/chess/`, la page du moteur, sur la même origine.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import { chromium, type Page } from 'playwright-core';
import { build } from 'vite';
import type { PlayMove } from './browser-entry.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
};

const site = mkdtempSync(join(tmpdir(), '3d-chess-'));
const built = await build({
  root: path('../..'),
  logLevel: 'error',
  build: {
    outDir: site,
    chunkSizeWarningLimit: 1000,
    rolldownOptions: { input: [path('../../index.html'), path('./browser-entry.ts')] },
  },
});
assert.ok('output' in built);
const entry =
  built.output.find((file) => file.type === 'chunk' && file.name === 'browser-entry')?.fileName ?? '';

/** Les modules demandés au serveur depuis le début de l'essai en cours. */
let modules: string[] = [];
let newerOnline = false;
let threadsMissing = false;
const NEWER = '2999-01-01T00:00:00.000Z';

function content(url: string) {
  if (url === '/chess/')
    return `<!doctype html><script>${readFileSync(path('../../vendor/shallowred/pages/register-coi-sw.js'), 'utf8')}</script>`;
  if (url === '/chess/coi-sw.js') return readFileSync(path('../../vendor/shallowred/pages/coi-sw.js'));
  if (!url.startsWith('/3D-chess/')) return undefined;
  if (threadsMissing && url.includes('/threadWorker-')) return undefined;
  const file = join(site, url.slice('/3D-chess/'.length) || 'index.html');
  if (!existsSync(file)) return undefined;
  if (file.endsWith('index.html') && newerOnline)
    return readFileSync(file, 'utf8').replace(/(name="built-at" content=")[^"]*/, `$1${NEWER}`);
  return readFileSync(file);
}

const server = createServer((request, response) => {
  const url = request.url ?? '';
  const type = TYPES[extname(url) || '.html'] ?? 'text/plain; charset=utf-8';
  if (url.endsWith('.wasm')) modules.push(url.slice(url.lastIndexOf('/') + 1));
  const body = content(url);
  response.writeHead(body ? 200 : 404, { 'content-type': type, 'cache-control': 'max-age=600' }).end(body);
});
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
const home = `${origin}/3D-chess/`;

// Un moteur qui n'aboutit jamais ne doit pas retenir la CI.
setTimeout(() => {
  throw new Error('L’essai n’a pas abouti en deux minutes.');
}, 120_000).unref();

const installed = '/opt/pw-browsers/chromium';
const browser = await chromium.launch({
  ...(existsSync(installed) ? { executablePath: installed } : { channel: 'chrome' }),
  // Sans carte graphique, Chrome ne dessine la scène que si on l'y autorise.
  args: ['--enable-unsafe-swiftshader'],
});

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
  server.close();
  rmSync(site, { recursive: true });
}
