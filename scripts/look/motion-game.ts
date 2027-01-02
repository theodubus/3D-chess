// Ce que `motion-report.ts` charge par Vite, avec la scène : une partie d'exemple jouée comme la page, sans la dessiner.
import { loadPlayerModel } from '../../test/player-model';
import { nameOf, playThrough } from '../../test/seated-game';
import { loadSalon } from '../../test/salon';
import { SeatedTable } from '../../test/seated-table';
import { EXAMPLES } from '../../src/game/examples';
import { readPgn } from '../../src/game/pgn';
import { Playback } from '../../src/game/playback';
import { type GameMotion, findingsIn } from './motion';

/** Le nombre de parties d'exemple. */
export const GAMES = EXAMPLES.length;

/** Joue cette partie d'exemple d'une traite, et rend ce que ses mouvements ont de plus fort. */
export async function watchGame(index: number): Promise<GameMotion> {
  const example = EXAMPLES[index];
  if (!example) throw new Error(`--game va de 0 à ${String(EXAMPLES.length - 1)}`);
  const game = readPgn(example.pgn);
  const table = new SeatedTable(await loadPlayerModel(), game.start, await loadSalon());
  const playback = new Playback(table.play, game);
  playback.play();
  const { plies, instants } = await playThrough(table, playback, () => playback.moving || table.play.busy, () => undefined, false);
  const moves = new Map(game.plies.map((ply, before) => [nameOf(ply), { ply: before + 1, ...ply }]));
  const findings = findingsIn(instants).flatMap((finding) => {
    const move = moves.get(finding.at);
    // Avant le premier coup, personne n'a encore bougé.
    return move ? [{ ...finding, ply: move.ply, at: `${String(move.number)}${move.color === 'w' ? '.' : '…'} ${move.san}` }] : [];
  });
  return { name: example.name, plies, findings };
}
