import { Chess, type Square } from 'chess.js';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { SeatedTable } from '../../test/seated-table';
import { gesturesOf } from '../game/gestures';
import { positionOf } from '../game/position';
import { STEP_SECONDS } from '../game/steps';
import { CHIN_REST, SIDE_REST } from './seat';

const model = await loadPlayerModel();
const PLACES = { menton: CHIN_REST, côté: SIDE_REST };

/** Une dame blanche qui prend un cavalier au fond de cette colonne, et rien d'autre près d'elles. */
function taking(file: string): Chess {
  const chess = new Chess();
  chess.clear();
  const away = file < 'e' ? 'h' : 'a';
  chess.put({ type: 'k', color: 'w' }, `${away}1`);
  chess.put({ type: 'k', color: 'b' }, `${away}5`);
  chess.put({ type: 'q', color: 'w' }, `${file}5` as Square);
  chess.put({ type: 'n', color: 'b' }, `${file}8` as Square);
  return chess;
}

// Le coup le plus lointain : le dos se penche au plus, et la main passe devant l'autre joueur. Trop long pour
// être rejoué à chaque mutant.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env).each([
  ['a', 'menton', 'côté'],
  ['b', 'côté', 'côté'],
  ['f', 'côté', 'menton'],
  ['h', 'menton', 'menton'],
] as const)('une prise en %s8, la main gauche de qui joue au %s, celle d’en face au %s', (file, own, facing) => {
  it('ne traverse ni la table, ni un bras, ni un corps, à l’aller comme au retour', () => {
    const chess = taking(file);
    const table = new SeatedTable(model, positionOf(chess));
    const { play } = table;
    // Ils attendent jusqu'à ce que chacun ait la main où on la veut.
    let waited = 0;
    while (play.postureOf('w')?.left !== PLACES[own] || play.postureOf('b')?.left !== PLACES[facing]) {
      if (waited > 600) throw new Error('les mains ne vont jamais là ensemble');
      waited += STEP_SECONDS;
      table.live();
    }
    const gestures = gesturesOf(chess.move({ from: `${file}5`, to: `${file}8` }));
    let step = 0;
    const pass = () => {
      table.live();
      step += 1;
      if (step % 4 === 0) table.measure(`pas ${String(step)}`);
    };
    gestures.forEach((gesture, index) => {
      play.begin(gesture, gestures[index + 1]);
      for (let done = false; !done; ) {
        done = play.step();
        pass();
      }
    });
    for (let seconds = 0; seconds < 1.5; seconds += STEP_SECONDS) pass();

    const { things, self, trunk, arms, rival } = table.worst;
    for (const { depth, at } of [things, self, trunk]) expect(depth, at).toBeLessThanOrEqual(0.003);
    expect(arms).toMatchObject({ depth: 0 });
    expect(rival).toMatchObject({ depth: 0 });
    expect(table.pieces.aside.children[0]?.position.distanceTo(new Vector3())).toBeGreaterThan(0.2);
  }, 30_000);
});
