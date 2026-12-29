import { Chess } from 'chess.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Engine } from '../../vendor/shallowred/src/engine/Engine';
import { FakeEngine } from '../../vendor/shallowred/src/engine/FakeEngine';
import type { connectEngine } from './connect';
import { type StartPlayer, findPlayer } from './player';

const connect = vi.hoisted(() => vi.fn<typeof connectEngine>());
vi.mock('./connect', () => ({ connectEngine: connect }));

const MODULES = JSON.stringify({ files: { 'shallowred-simd.wasm': { bytes: 2000 } } });
const budget = () => ({ wtime: 1000, btime: 1000, winc: 0, binc: 0 });
const fetched = vi.fn<typeof fetch>();

async function found(): Promise<StartPlayer> {
  const startPlayer = await findPlayer();
  if (!startPlayer) throw new Error('aucun moteur trouvé');
  return startPlayer;
}

beforeEach(() => {
  fetched.mockReset().mockImplementation(() => Promise.resolve(new Response(MODULES)));
  connect.mockReset().mockImplementation(() => Promise.resolve({ engine: new FakeEngine(), route: 'single' }));
  vi.stubGlobal('fetch', fetched);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it('findPlayer trouve le moteur publié avec la page, sans rien en télécharger', async () => {
  await found();
  // Demandé au serveur même si le navigateur en garde un : il est peut-être d'avant la page.
  expect(fetched.mock.calls).toEqual([['engine/modules.json', { cache: 'no-cache' }]]);
  expect(connect).not.toHaveBeenCalled();
});

it('findPlayer ne propose rien quand le serveur répond une page à la place, ou rien', async () => {
  fetched.mockResolvedValueOnce(new Response('<!doctype html>'));
  expect(await findPlayer()).toBeUndefined();
  fetched.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  expect(await findPlayer()).toBeUndefined();
});

it('donne un joueur prêt, qui cherche ses coups, et dit la part téléchargée', async () => {
  const shares = vi.fn();
  connect.mockImplementationOnce((_, onDownload) => {
    onDownload?.('shallowred-simd', 500);
    onDownload?.('shallowred-simd', 2000);
    return Promise.resolve({ engine: new FakeEngine(), route: 'single' });
  });
  const player = await (await found())(shares);

  expect(shares.mock.calls).toEqual([[0.25], [1]]);
  // Le moteur factice joue le premier coup légal.
  const chess = new Chess();
  chess.move('e4');
  const [reply] = chess.moves({ verbose: true });
  expect(await player.search('position startpos moves e2e4', budget, 'b')).toBe(reply?.lan);
  await player.dispose();
  await expect(player.search('position startpos', budget, 'w')).rejects.toThrow('n’est pas disponible');
});

it('dit pourquoi le moteur ne démarre pas', async () => {
  const startPlayer = await found();
  connect.mockRejectedValueOnce(new Error('Le moteur n’a pas pu être téléchargé (404).'));
  await expect(startPlayer(vi.fn())).rejects.toThrow('Le moteur n’a pas pu être téléchargé (404).');

  const mute: Engine = { send: vi.fn(), onLine: () => vi.fn(), dispose: () => Promise.resolve() };
  connect.mockResolvedValueOnce({ engine: mute, route: 'single' });
  vi.useFakeTimers();
  const starting = expect(startPlayer(vi.fn())).rejects.toThrow('Délai de réponse UCI dépassé.');
  // Un téléphone lent a vingt secondes.
  await vi.advanceTimersByTimeAsync(19_999);
  expect(vi.getTimerCount()).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
  vi.useRealTimers();
  await starting;
});

it('rend l’erreur d’un moteur qui s’arrête pendant qu’il cherche', async () => {
  const player = await (await found())(vi.fn());
  const [onFailure] = connect.mock.lastCall ?? [];
  const search = expect(player.search('position startpos', budget, 'w')).rejects.toThrow('plus de mémoire');
  onFailure?.('plus de mémoire');
  await search;
});
