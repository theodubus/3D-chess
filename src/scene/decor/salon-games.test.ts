import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../../test/player-model';
import { SalonTable, loadSalon } from '../../../test/salon';
import { playThrough } from '../../../test/seated-game';
import { EXAMPLES } from '../../game/examples';
import { readPgn } from '../../game/pgn';
import { Playback } from '../../game/playback';

const model = await loadPlayerModel();
/**
 * Jusqu'où se casse un poignet, en degrés. Mesuré : 48,6 au pire, à 4. fxg7 des coups spéciaux, 46 ailleurs, contre 41 au
 * bord d'une chaise : dans un fauteuil, le bassin se soulève moins. Théo a déjà préféré un geste à 48 (D-0025).
 */
const MOST_BENT = 50;

// Les trois autres parties sont dans `salon-more-games.test.ts` : elles se jouent en même temps. Trop longues pour juger un mutant, comme les autres parties entières.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env).each(EXAMPLES.slice(0, 2))('$name, jouée dans le salon', ({ pgn }) => {
  it('se joue adossé aux coussins, sans qu’une main traverse rien, ni qu’un corps entre dans son siège', async () => {
    const game = readPgn(pgn);
    const table = new SalonTable(model, game.start, await loadSalon());
    const { play, worst, pressed } = table;
    const playback = new Playback(play, game);
    playback.play();
    const played = await playThrough(table, playback, () => playback.moving || play.busy, () => undefined);

    expect(played.plies).toBe(game.plies.length);
    // Les mêmes bornes qu'au bord d'une chaise (`seated-games.test.ts`).
    expect(worst.things.depth, worst.things.at).toBeLessThan(0.003);
    expect(worst.trunk.depth, worst.trunk.at).toBeLessThan(0.003);
    expect(worst.self.depth, worst.self.at).toBeLessThan(0.004);
    expect(worst.arms).toMatchObject({ depth: 0 });
    expect(worst.rival).toMatchObject({ depth: 0 });
    for (const [at, angle] of played.wrists) expect(angle, `poignet : ${at}`).toBeLessThan(MOST_BENT);
    // Mesuré : 4,4 millimètres en un point, par une mesure qui exagère près d'un bord, et rien dans un dossier.
    expect(pressed.cushion.depth, pressed.cushion.at).toBeLessThan(0.005);
    expect(pressed.chair).toMatchObject({ depth: 0 });
  }, 120_000);
});
