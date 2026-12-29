import { Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { describe, expect, it } from 'vitest';
import { boneAt, loadPlayerModel } from '../../test/player-model';
import { EXAMPLES } from '../game/examples';
import { positionAfter, readPgn } from '../game/pgn';
import { Playback } from '../game/playback';
import { STEP_SECONDS } from '../game/steps';
import { squareCenter } from './board';
import { Body } from './body';
import { TableClock } from './clock';
import { PieceMesh, type PieceSet, createPieces } from './pieces';
import { SeatedPlay } from './seated-play';
import { TABLE } from './table';

const model = await loadPlayerModel();
const SIDES = ['right', 'left'] as const;
/** Une image sur dix-neuf, à 240 pas par seconde : douze mesures par seconde de jeu. */
const EVERY = 19;

/** Ce que la peau des bras a traversé au pire, en mètres, et à quel coup. */
class Worst {
  depth = 0;
  at = '';

  see(depth: number, at: string): void {
    if (depth > this.depth) Object.assign(this, { depth, at });
  }
}

function standing(pieces: PieceSet): string[] {
  return pieces.children
    .map((mesh) => (mesh instanceof PieceMesh ? `${mesh.name} ${mesh.position.toArray().join()}` : mesh.name))
    .sort();
}

// Vingt secondes par passage : rejouées pour chaque mutant, ces parties prendraient des jours. Les
// tests de chaque module jugent les mutants à leur place.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env).each([
  ...EXAMPLES.map((example) => ({ ...example, thinking: 0 })),
  // Comme en direct : assez de temps à chaque coup pour poser le menton sur sa main et bouger.
  ...EXAMPLES.slice(-1).map((example) => ({ ...example, name: `${example.name}, en réfléchissant`, thinking: 5 })),
])('$name, jouée à la main par les deux joueurs', ({ pgn, thinking }) => {
  it('se joue en entier sans que rien ne se traverse, et la scène reste celle de chess.js', () => {
    const game = readPgn(pgn);
    const pieces = createPieces(game.start);
    pieces.obstacle = new TableClock();
    const play = new SeatedPlay(pieces);
    const [white, black] = (['w', 'b'] as const).map((color) => {
      const body = new Body(clone(model), {});
      if (color === 'b') body.rotation.y = Math.PI;
      play.seat(color, body);
      return body;
    });
    if (!white || !black) throw new Error('personne à table');
    const playback = new Playback(play, game);
    const [things, themselves, other] = [new Worst(), new Worst(), new Worst()];
    let heads = Infinity;
    let plies = 0;
    let led = 0;
    /** Les pas qui restent à réfléchir, un peu plus ou un peu moins à chaque coup. */
    let rest = 0;

    playback.next();
    for (let step = 1; !playback.atEnd || playback.moving; step += 1) {
      const before = playback.ply;
      if (playback.moving) rest = (0.4 + thinking * (0.5 + (plies % 5) / 4)) / STEP_SECONDS;
      else if (rest > 0) rest -= 1;
      else playback.next();
      playback.advance(STEP_SECONDS);
      play.live(STEP_SECONDS);
      const { ply } = playback;
      if (ply !== before) {
        // Le coup d'avant est joué : l'échiquier est celui de chess.js.
        const expected = createPieces(positionAfter(game, plies));
        if (plies > 0) expect(standing(expected)).toEqual(before ? standing(pieces) : []);
        plies += 1;
      }
      if (play.leading?.holding) led += 1;
      if (step % EVERY > 0) continue;

      play.pose();
      const at = ply ? `${String(ply.number)}${ply.color} ${ply.san}` : '';
      const solid = pieces.solids(play.leading ? pieces.inAir : []);
      const seen = new Vector3();
      for (const [body, rival, turn] of [[white, black, 1], [black, white, -1]] as const) {
        for (const side of SIDES) {
          body.feel(side, (point) => {
            seen.set(turn * point.x, point.y - TABLE.height, turn * point.z);
            things.see(solid(seen), at);
            themselves.see(body.depthAt(side === 'right' ? 'left' : 'right', point), at);
            seen.set(-point.x, point.y, -point.z);
            for (const arm of SIDES) other.see(rival.depthAt(arm, seen), at);
          });
        }
      }
      heads = Math.min(heads, boneAt(white, 'head').distanceTo(boneAt(black, 'head')));
    }

    expect(plies).toBe(game.plies.length);
    expect(standing(pieces)).toEqual(standing(createPieces(positionAfter(game, plies))));
    expect(pieces.children.every((mesh) => mesh.position.y === squareCenter('a1').y)).toBe(true);
    expect(led).toBeGreaterThan(40 * plies);
    // Trois millimètres : le bout arrondi d'un doigt contre la pièce qu'il lâche, ou contre
    // sa voisine quand le roi et la tour roquent à deux doigts l'un de l'autre. Cela ne se voit pas.
    expect(things.depth, things.at).toBeLessThan(0.003);
    // Un bras n'est ici qu'un cylindre, plus large que lui par endroits.
    expect(themselves.depth, themselves.at).toBeLessThan(0.004);
    expect(other).toMatchObject({ depth: 0 });
    expect(heads).toBeGreaterThan(0.45);
  }, 30_000);
});
