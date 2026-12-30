import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { playsCleanly } from '../../test/seated-game';
import { SeatedTable } from '../../test/seated-table';
import { EXAMPLES } from '../game/examples';
import { readPgn } from '../game/pgn';
import { Playback } from '../game/playback';

const model = await loadPlayerModel();

// La suite de `seated-games.test.ts`, qui se joue en même temps.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env).each(EXAMPLES.slice(2))('$name', ({ pgn }) => {
  it('se joue aussi à la main, d’une traite', async () => {
    const game = readPgn(pgn);
    const table = new SeatedTable(model, game.start);
    const playback = new Playback(table.play, game);
    playback.play();
    const { plies, heads } = await playsCleanly(table, game, playback, () => playback.moving || table.play.busy);

    expect(plies).toBe(game.plies.length);
    expect(heads).toBeGreaterThan(0.45);
  }, 60_000);
});
