import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { playsCleanly } from '../../test/seated-game';
import { SeatedTable } from '../../test/seated-table';
import { EXAMPLES } from '../game/examples';
import { LiveGame, type Thinker } from '../game/live';
import { readPgn } from '../game/pgn';
import { STEP_SECONDS } from '../game/steps';

const model = await loadPlayerModel();

/** Un moteur qui rejoue une partie, et met à chaque coup de quoi poser le menton sur sa main, ou à peine. */
class Replayer implements Thinker {
  private found: (() => void) | undefined;
  private left = 0;
  private played = 0;

  constructor(private readonly moves: readonly string[]) {}

  search(): Promise<string> {
    const move = this.moves[this.played];
    if (move === undefined) throw new Error('la partie est finie');
    // Une réponse aussitôt, puis de deux à neuf secondes.
    this.left = [0.05, 2.1, 5.3, 3.4, 8.9][this.played % 5] ?? 0;
    this.played += 1;
    return new Promise((resolve) => {
      this.found = () => {
        resolve(move);
      };
    });
  }

  /** Laisse passer ce temps, en secondes ; vrai au pas où un coup est trouvé. */
  think(seconds: number): boolean {
    this.left -= seconds;
    if (this.left > 0 || !this.found) return false;
    this.found();
    this.found = undefined;
    return true;
  }
}

// Comme `seated-games.test.ts`, trop long pour être rejoué à chaque mutant.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env).each([EXAMPLES[2], EXAMPLES[4]])('$name, en direct', (example) => {
  it('se joue à la main, chacun réfléchissant à son tour, sans que rien ne se traverse', async () => {
    const game = readPgn(example?.pgn ?? '');
    const chess = new Chess();
    chess.loadPgn(example?.pgn ?? '');
    const table = new SeatedTable(model, game.start);
    const thinker = new Replayer(chess.history({ verbose: true }).map(({ lan }) => lan));
    let seconds = 0;
    const leader = new LiveGame(
      table.play,
      thinker,
      { control: { initialMs: 3_600_000, incrementMs: 0 }, clockDuringGestures: false },
      undefined,
      () => seconds * 1000,
    );
    const { plies } = await playsCleanly(table, game, leader, () => {
      seconds += STEP_SECONDS;
      const more = () => !leader.end || leader.moving || table.play.busy;
      // Le coup trouvé arrive par une promesse : il faut lui laisser le temps d'arriver.
      return thinker.think(STEP_SECONDS) ? new Promise((resolve) => setTimeout(() => { resolve(more()); })) : more();
    });
    expect(plies).toBe(game.plies.length);
    expect(leader.end?.reason).toBe('checkmate');
  }, 60_000);
});
