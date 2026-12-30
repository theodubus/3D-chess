// Mesure tous les mouvements des joueurs dans les parties d'exemple, et nomme les pires demi-coups : `npm run look:motion`,
// à lancer avant chaque lien. Le mode d'emploi est dans le skill `regarder-le-rendu`.
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';
import { type GameMotion, reportOf } from './motion.ts';

/** Charge la scène comme le fait la page ; `motion-game.ts` importe des modules que Node ne lit pas seul. */
async function loadGames() {
  const { module } = await runnerImport<{ GAMES: number; watchGame: (game: number) => Promise<GameMotion> }>(
    fileURLToPath(new URL('motion-game.ts', import.meta.url)),
    { root: fileURLToPath(new URL('../..', import.meta.url)), configFile: false, logLevel: 'error' },
  );
  return module;
}

/** Joue cette partie dans un fil à elle : ensemble, elles prennent le temps de la plus longue. */
function watched(game: number): Promise<GameMotion & { game: number }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: game });
    worker.once('message', (motion: GameMotion) => { resolve({ ...motion, game }); });
    worker.once('error', reject);
  });
}

if (isMainThread) {
  const { values } = parseArgs({ options: { game: { type: 'string' }, most: { type: 'string', default: '8' } } });
  const began = Date.now();
  const all = Array.from({ length: (await loadGames()).GAMES }, (_, game) => game);
  const games = await Promise.all((values.game === undefined ? all : [Number(values.game)]).map(watched));
  const plies = games.reduce((sum, game) => sum + game.plies, 0);
  console.log(reportOf(games, Number(values.most)));
  console.log(`\n${String(plies)} demi-coups mesurés en ${String(Math.round((Date.now() - began) / 1000))} s.`);
} else {
  const { watchGame } = await loadGames();
  parentPort?.postMessage(await watchGame(workerData as number));
}
