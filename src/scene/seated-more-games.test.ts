import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { playsCleanly, playsSmoothly } from '../../test/seated-game';
import { SeatedTable } from '../../test/seated-table';
import { EXAMPLES } from '../game/examples';
import { readPgn } from '../game/pgn';
import { Playback } from '../game/playback';

const model = await loadPlayerModel();

// Les seules prises de ces parties où la main emporte d'abord l'autre pièce : un cavalier y arrive par-dessus une voisine,
// et la case se libère sous lui d'un coup. Toutes les autres se poussent.
const TAKEN_FIRST: Record<string, string[]> = {
  'La partie de l’Opéra': ['10w Nxb5', '15b Nxd7'],
  'Deep Blue bat Kasparov': ['8w Nxe6'],
};
// Les coups où Théo a vu le poignet se casser (T-0033), loin sous la limite.
const GENTLE: Record<string, string[]> = { 'Coups spéciaux': ['7w Be2', '8w O-O'] };

// La suite de `seated-games.test.ts`, qui se joue en même temps.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env).each(EXAMPLES.slice(2))('$name', ({ name, pgn }) => {
  it('se joue aussi à la main, d’une traite', async () => {
    const game = readPgn(pgn);
    const table = new SeatedTable(model, game.start);
    const playback = new Playback(table.play, game);
    playback.play();
    const played = await playsCleanly(table, game, playback, () => playback.moving || table.play.busy);
    const { plies, heads, wrists, pushes, takenFirst } = played;

    expect(plies).toBe(game.plies.length);
    expect(heads).toBeGreaterThan(0.45);
    expect(pushes.length).toBeGreaterThan(3);
    playsSmoothly(played);
    expect(takenFirst).toEqual(TAKEN_FIRST[name] ?? []);
    for (const move of GENTLE[name] ?? []) expect(wrists.get(move), move).toBeLessThan(40);
  }, 60_000);
});
