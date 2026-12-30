import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { SeatedTable } from '../../test/seated-table';
import { emptyAside } from '../game/aside';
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

/** Attend que la main gauche de chacun soit là où on la veut ; où elle veut, pour qui n'est pas nommé. */
function waitFor(table: SeatedTable, white?: keyof typeof PLACES, black?: keyof typeof PLACES): void {
  const { play } = table;
  const there = (color: Color, place?: keyof typeof PLACES) => !place || play.postureOf(color)?.left === PLACES[place];
  let waited = 0;
  while (!there('w', white) || !there('b', black)) {
    if (waited > 600) throw new Error('les mains ne vont jamais là ensemble');
    waited += STEP_SECONDS;
    table.live();
  }
}

/** Joue ce coup jusqu'à ce que les mains soient rentrées, et mesure ce qui se traverse soixante fois par seconde. */
function playMeasured(table: SeatedTable, move: Move): void {
  const { play } = table;
  const gestures = gesturesOf(move);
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
    waitFor(table, own, facing);
    playMeasured(table, chess.move({ from: `${file}5`, to: `${file}8` }));

    const { things, self, trunk, arms, rival } = table.worst;
    for (const { depth, at } of [things, self, trunk]) expect(depth, at).toBeLessThanOrEqual(0.003);
    expect(arms).toMatchObject({ depth: 0 });
    expect(rival).toMatchObject({ depth: 0 });
    expect(table.pieces.aside.children[0]?.position.distanceTo(new Vector3())).toBeGreaterThan(0.2);
  }, 30_000);
});

// Entre ces pièces, la main plonge plus que prévu : le dos se penche à 28 degrés, juste assez peu pour que la main
// gauche reste où elle est. L'avant-bras entrait alors de 23 millimètres dans la table.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env)('9. Nd5, la main gauche restée à côté de l’échiquier', () => {
  it('ne traverse pas la table', () => {
    const chess = new Chess();
    chess.loadPgn('1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7');
    const table = new SeatedTable(model, positionOf(chess));
    waitFor(table, 'côté', 'côté');
    playMeasured(table, chess.move('Nd5'));

    const { things, self, trunk } = table.worst;
    for (const { depth, at } of [things, self, trunk]) expect(depth, at).toBeLessThanOrEqual(0.003);
  }, 30_000);
});

// La main droite attend que la gauche ait quitté le menton. Sans compter cette attente en choisissant comment tenir le fou,
// elle croyait la gauche encore au menton, écartait les bonnes prises, et son pouce entrait de douze millimètres dans le roi.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env).each([
  ['1. e4 e5 2. Nf3', 'Bc5'],
  ['1. e4 e6 2. d4', 'Bb4+'],
  ['1. e4 e5 2. d3 d6', 'Bg5'],
])('après %s, %s, la main gauche au menton', (played, san) => {
  it('ne traverse pas les pièces voisines du fou', () => {
    const chess = new Chess();
    chess.loadPgn(played);
    const table = new SeatedTable(model, positionOf(chess));
    const player = chess.turn();
    table.play.show(positionOf(chess), emptyAside(), player);
    waitFor(table, ...(player === 'w' ? (['menton'] as const) : ([undefined, 'menton'] as const)));
    playMeasured(table, chess.move(san));

    const { things, self, trunk } = table.worst;
    for (const { depth, at } of [things, self, trunk]) expect(depth, at).toBeLessThanOrEqual(0.003);
  }, 30_000);
});

// Quinze pièces sorties remplissent leurs files jusqu'à la dernière, là où la main droite s'appuie pour aller chercher la dame.
describe.skipIf('STRYKER_MUTATOR_WORKER' in process.env).each([
  ['b', '8/k7/8/8/8/8/4p3/7K b - - 0 1', 'e1=Q'],
  ['w', '7k/4P3/8/8/8/8/K7/8 w - - 0 1', 'e8=Q'],
] as const)('une promotion, toutes les pièces d’en face sorties (%s)', (player, fen, san) => {
  it('ne pose pas la main dans les pièces prises', () => {
    const chess = new Chess(fen);
    const table = new SeatedTable(model, positionOf(chess));
    const taken = player === 'w' ? 'b' : 'w';
    const kinds = 'ppnbpprbpnpprqp'.split('') as PieceSymbol[];
    const aside = { ...emptyAside(), [taken]: kinds.map((type) => ({ color: taken, type })), [player]: [{ color: player, type: 'q' }] };
    table.play.show(positionOf(chess), aside, player);
    playMeasured(table, chess.move(san));

    const { things, self, trunk } = table.worst;
    for (const { depth, at } of [things, self, trunk]) expect(depth, at).toBeLessThanOrEqual(0.003);
  }, 30_000);
});
