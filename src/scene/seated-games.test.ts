import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { playThrough, playsNaturally, playsSmoothly, standing } from '../../test/seated-game';
import { SeatedTable } from '../../test/seated-table';
import { EXAMPLES } from '../game/examples';
import { positionAfter, readPgn } from '../game/pgn';
import { Playback } from '../game/playback';
import { squareCenter } from './board';
import { createPieces } from './pieces';

const model = await loadPlayerModel();

// Plusieurs secondes par partie : rejouées pour chaque mutant, elles prendraient des jours. Les tests de
// chaque module jugent les mutants à leur place. Les trois autres parties sont dans
// `seated-more-games.test.ts`, et celles en direct dans `seated-live.test.ts` : ils se jouent en même temps.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env).each(EXAMPLES.slice(0, 2))('$name, jouée à la main par les deux joueurs', ({ pgn }) => {
  it('se joue en entier sans que rien ne se traverse, et la scène reste celle de chess.js', async () => {
    const game = readPgn(pgn);
    const table = new SeatedTable(model, game.start);
    const { pieces, play } = table;
    const playback = new Playback(play, game);
    // D'une traite, comme le bouton « Lecture » ; la partie finie, les mains rentrent encore.
    playback.play();
    const played = await playThrough(
      table,
      playback,
      () => playback.moving || play.busy,
      (plies, before) => {
        // Le coup d'avant est joué : l'échiquier est celui de chess.js.
        const expected = createPieces(positionAfter(game, plies));
        if (plies > 0) expect(standing(expected)).toEqual(before ? standing(pieces) : []);
      },
    );
    const { plies, led, heads } = played;
    const { things, self: themselves, trunk, arms: other, rival } = table.worst;

    expect(plies).toBe(game.plies.length);
    expect(standing(pieces)).toEqual(standing(createPieces(positionAfter(game, plies))));
    expect(pieces.children.every((mesh) => mesh.position.y === squareCenter('a1').y)).toBe(true);
    expect(led).toBeGreaterThan(40 * plies);
    // Trois millimètres : la pulpe d'un doigt contre la pièce qu'il prend, tient ou lâche, ou contre sa
    // voisine. Elle s'écrase d'autant, et cela ne se voit pas. Un bras contre celui d'en face, rien.
    expect(things.depth, things.at).toBeLessThan(0.003);
    expect(trunk.depth, trunk.at).toBeLessThan(0.003);
    // Un bras n'est ici qu'un cylindre, plus large que lui par endroits.
    expect(themselves.depth, themselves.at).toBeLessThan(0.004);
    expect(other).toMatchObject({ depth: 0 });
    expect(rival).toMatchObject({ depth: 0 });
    expect(heads).toBeGreaterThan(0.45);
    playsNaturally(played);
    playsSmoothly(played);
    // Chaque prise de ces deux parties se pousse.
    expect(played.pushes.length).toBeGreaterThan(8);
    expect(played.takenFirst).toEqual([]);
  }, 60_000);
});
