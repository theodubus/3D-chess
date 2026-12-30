import type { Vector3 } from 'three';
import { expect } from 'vitest';
import { type Game, type Ply, positionAfter } from '../src/game/pgn';
import { STEP_SECONDS } from '../src/game/steps';
import { PieceMesh, type PieceSet, createPieces } from '../src/scene/pieces';
import { boneAt } from './player-model';
import { KINDS, type SeatedTable } from './seated-table';

// Soixante mesures par seconde tant qu'une main va quelque part, dix quand les joueurs ne font que respirer.
const EVERY = { busy: 4, quiet: 24 };
/**
 * Ce qu'on tolère, en mètres. Trois millimètres : la pulpe d'un doigt contre la pièce qu'il prend, tient ou
 * lâche, ou contre sa voisine ; elle s'écrase d'autant, et cela ne se voit pas. Un bras contre un autre, rien.
 */
const TOLERATED = { things: 0.003, self: 0.003, trunk: 0.003, arms: 0, rival: 0 } as const;

/**
 * De combien un coude bouge au plus entre deux images d'un soixantième de seconde, en mètres. Une main va
 * jusqu'à trente-quatre millimètres ; le coude suit aussi l'épaule, un peu plus. Au-delà, il saute.
 */
const FASTEST_ELBOW = 0.045;

/** Où est chaque pièce sur l'échiquier. */
export function standing(pieces: PieceSet): string[] {
  return pieces.children
    .map((mesh) => (mesh instanceof PieceMesh ? `${mesh.name} ${mesh.position.toArray().join()}` : mesh.name))
    .sort();
}

/** Qui mène la partie : la lecture d'un PGN, ou une partie en direct. */
export interface Leader {
  readonly ply: Ply | undefined;
  advance(seconds: number): void;
}

/** Ce qu'une partie entière a montré, traversées mises à part : elles sont dans la table. */
interface Played {
  plies: number;
  /** Combien de pas une main a tenu une pièce. */
  led: number;
  /** Au plus près, l'écart entre les deux têtes, en mètres. */
  heads: number;
  /** Le plus grand bond d'un coude entre deux images, en mètres, et à quel moment. */
  elbows: { jump: number; at: string };
}

/**
 * Joue une partie entière comme la page, pas à pas, et mesure ce qui se traverse. `goOn` dit si elle dure encore ;
 * ce qu'il attend, on l'attend. `landed` est appelé quand un demi-coup est joué, avec leur nombre, et quand le
 * premier commence.
 */
export async function playThrough(
  table: SeatedTable,
  leader: Leader,
  goOn: () => boolean | Promise<boolean>,
  landed: (plies: number, before: Ply | undefined) => void,
): Promise<Played> {
  const { play } = table;
  let [plies, led, heads] = [0, 0, Infinity];
  let before: Ply | undefined;
  const elbows = { jump: 0, at: '' };
  let bent: { step: number; at: Vector3[] } | undefined;
  for (let step = 0; ; step += 1) {
    const more = goOn();
    if (!(typeof more === 'boolean' ? more : await more)) break;
    leader.advance(STEP_SECONDS);
    table.live();
    const { ply } = leader;
    if (ply && ply !== before) {
      landed(plies, before);
      plies += 1;
      before = ply;
    }
    if (play.leading?.holding) led += 1;
    if (step % (play.busy ? EVERY.busy : EVERY.quiet) > 0) continue;
    const at = ply ? `${String(ply.number)}${ply.color} ${ply.san}` : 'départ';
    table.measure(at);
    heads = Math.min(heads, boneAt(table.white, 'head').distanceTo(boneAt(table.black, 'head')));
    const now = [table.white, table.black].flatMap((body) => ['forearmL', 'forearmR'].map((bone) => boneAt(body, bone)));
    // Deux mesures plus éloignées l'une de l'autre ne sont pas deux images de suite.
    const last = bent?.step === step - EVERY.busy ? bent.at : now;
    const jump = Math.max(...now.map((elbow, index) => elbow.distanceTo(last[index] ?? elbow)));
    if (jump > elbows.jump) Object.assign(elbows, { jump, at });
    bent = { step, at: now };
  }
  return { plies, led, heads, elbows };
}

/** La même chose, et vérifie que rien ne se traverse, qu'aucun coude ne saute, et qu'à chaque demi-coup l'échiquier est celui de chess.js. */
export async function playsCleanly(
  table: SeatedTable,
  game: Game,
  leader: Leader,
  goOn: () => boolean | Promise<boolean>,
): Promise<Played> {
  const now = (plies: number) => {
    expect(standing(table.pieces)).toEqual(standing(createPieces(positionAfter(game, plies))));
  };
  const played = await playThrough(table, leader, goOn, now);
  now(played.plies);
  for (const kind of KINDS) {
    const { depth, at } = table.worst[kind];
    expect(depth, `${kind} : ${at}`).toBeLessThanOrEqual(TOLERATED[kind]);
  }
  expect(played.elbows.jump, `un coude saute : ${played.elbows.at}`).toBeLessThan(FASTEST_ELBOW);
  return played;
}
