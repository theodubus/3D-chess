import { Chess, type Color, type Piece, SQUARES, type Square } from 'chess.js';
import { Euler, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../game/examples';
import { type Gesture, gesturesOf } from '../game/gestures';
import { asideAfter, positionAfter, readPgn } from '../game/pgn';
import { Playback } from '../game/playback';
import { type Position, positionOf } from '../game/position';
import specialMoves from '../game/special-moves.pgn?raw';
import { STEP_SECONDS, StepClock } from '../game/steps';
import { BOARD, BOARD_SIDE, squareCenter } from './board';
import { HAND, HAND_LIMITS } from './carry';
import { CLOCK, TableClock } from './clock';
import { PieceMesh, PieceSet, asidePlace, createPieces } from './pieces';
import { createScene } from './scene';
import type { Hand } from './settings';
import { TABLE } from './table';

const setUp = () =>
  createPieces(positionOf(new Chess())).children.filter((child) => child instanceof PieceMesh);

/** Les pièces du départ, pour leurs noms et leurs tailles ; qui juge comment elles se font les refait. */
const startingPieces = setUp();

/** De quoi trouver l'une de ces pièces par son nom. */
const finderIn = (pieces: readonly PieceMesh[]) => (name: string) => {
  const piece = pieces.find((mesh) => mesh.name === name);
  if (!piece) throw new Error(`pièce absente : ${name}`);
  return piece;
};
const find = finderIn(startingPieces);

describe('createPieces', () => {
  it('pose chaque pièce d’une position au centre de sa case, et aucune autre', () => {
    const fen = '4k3/P7/8/3n4/8/8/8/R3K3 w - - 0 1';
    const position = positionOf(new Chess(fen));
    const pieces = createPieces(position);
    const seen = new Map<Square, Piece>();
    for (const child of pieces.children) {
      if (!(child instanceof PieceMesh)) throw new Error('objet inattendu parmi les pièces');
      const square = SQUARES.find((name) => squareCenter(name).equals(child.position));
      if (square) seen.set(square, child.piece);
    }

    expect(pieces.name).toBe('pieces');
    expect(pieces.children).toHaveLength(5);
    expect(seen).toEqual(position);
  });

  it('nomme chaque pièce par sa couleur et son type', () => {
    const names = setUp().map((piece) => piece.name);
    const count = (name: string) => names.filter((other) => other === name).length;

    for (const color of ['white', 'black']) {
      expect(count(`${color}-pawn`)).toBe(8);
      for (const type of ['rook', 'knight', 'bishop']) expect(count(`${color}-${type}`)).toBe(2);
      for (const type of ['queen', 'king']) expect(count(`${color}-${type}`)).toBe(1);
    }
  });

  it('donne la même forme aux deux couleurs, et une matière plus claire aux blancs', () => {
    const find = finderIn(setUp());
    const white = find('white-queen');
    const black = find('black-queen');
    const { r, g, b } = white.material.color;

    expect(white.geometry).toBe(black.geometry);
    expect(white.geometry).not.toBe(find('white-king').geometry);
    expect(r + g + b).toBeGreaterThan(
      5 * (black.material.color.r + black.material.color.g + black.material.color.b),
    );
  });

  it('donne aux blancs un ton d’ivoire, pas un blanc pur', () => {
    const { r, b } = finderIn(setUp())('white-queen').material.color;

    expect(r).toBeGreaterThan(b + 0.2);
  });

  it('tourne chaque camp vers l’autre, de trois quarts', () => {
    const find = finderIn(setUp());
    const facing = (name: string) => new Vector3(1, 0, 0).applyEuler(find(name).rotation);

    expect(facing('white-knight').z).toBeLessThan(-0.3);
    expect(facing('black-knight').z).toBeGreaterThan(0.3);
    expect(Math.abs(facing('white-knight').x)).toBeGreaterThan(0.7);
    expect(facing('white-knight').add(facing('black-knight')).length()).toBeCloseTo(0, 9);
  });

  it('porte et reçoit des ombres', () => {
    for (const piece of setUp()) {
      expect(piece.castShadow).toBe(true);
      expect(piece.receiveShadow).toBe(true);
    }
  });
});

/** Ce qu'on voit sur l'échiquier de la scène, relu des pièces elles-mêmes. */
function seenOn(pieces: PieceSet): Position {
  const seen = new Map<Square, Piece>();
  for (const mesh of meshesOf(pieces)) {
    const at = mesh.getWorldPosition(new Vector3());
    at.y -= TABLE.height;
    const square = SQUARES.find((name) => squareCenter(name).distanceTo(at) < 1e-9);
    if (!square) throw new Error(`pièce hors de toute case : ${mesh.name}`);
    if (seen.has(square)) throw new Error(`deux pièces en ${square}`);
    expect(mesh.scale.toArray()).toEqual([1, 1, 1]);
    seen.set(square, mesh.piece);
  }
  return seen;
}

function meshesOf(pieces: PieceSet): PieceMesh[] {
  return pieces.children.filter((child) => child instanceof PieceMesh);
}

/** Joue un geste jusqu'au bout, et rend le nombre de ses pas. */
function perform(pieces: PieceSet, gesture: Gesture, eachStep?: () => void): number {
  pieces.begin(gesture);
  return finishGesture(pieces, eachStep);
}

/** Finit le geste commencé, et rend le nombre de pas qu'il y faut. */
function finishGesture(pieces: PieceSet, eachStep?: () => void): number {
  for (let steps = 1; steps < 10_000; steps += 1) {
    const done = pieces.step();
    eachStep?.();
    if (done) return steps;
  }
  throw new Error('le geste ne finit pas');
}

function radiusOf({ geometry }: PieceMesh): number {
  const at = geometry.getAttribute('position');
  return Math.max(
    ...Array.from({ length: at.count }, (_, index) => Math.hypot(at.getX(index), at.getZ(index))),
  );
}

function heightOf({ geometry }: PieceMesh): number {
  geometry.computeBoundingBox();
  return geometry.boundingBox?.max.y ?? NaN;
}

const sizes = new Map<PieceMesh['geometry'], { radius: number; height: number }>();

/** La place que prend une pièce, mesurée une fois par forme. */
function extentOf(mesh: PieceMesh): { radius: number; height: number } {
  const size = sizes.get(mesh.geometry) ?? { radius: radiusOf(mesh), height: heightOf(mesh) };
  sizes.set(mesh.geometry, size);
  return size;
}

/** Les pièces du départ que chess.js n'a plus, par leur nom dans la scène. */
function missingFrom(chess: Chess): string[] {
  const left = [...positionOf(chess).values()];
  const missing = startingPieces.filter(({ piece: { color, type } }) => {
    const index = left.findIndex((piece) => piece.color === color && piece.type === type);
    if (index >= 0) left.splice(index, 1);
    return index < 0;
  });
  return missing.map(({ name }) => name).sort();
}

function namesOf(pieces: PieceSet): string[] {
  return pieces.aside.children.map(({ name }) => name).sort();
}

/** Les pièces posées à côté de l'échiquier et leur place, dans un ordre qui ne dépend que d'elles. */
function laidAside(pieces: PieceSet): string[] {
  return pieces.aside.children
    .map(({ name, position }) => `${name} ${position.toArray().map((value) => value.toFixed(6)).join(' ')}`)
    .sort();
}

const fenPieces = (fen: string) => createPieces(positionOf(new Chess(fen)));

describe('PieceSet', () => {
  it('rejoue la partie de test de bout en bout, et montre à chaque demi-coup les pièces de chess.js', () => {
    const game = readPgn(specialMoves);
    const pieces = createPieces(game.start);
    createScene(pieces).updateMatrixWorld();
    const chess = new Chess();
    expect(seenOn(pieces)).toEqual(positionOf(chess));

    for (const { san, gestures } of game.plies) {
      for (const gesture of gestures) perform(pieces, gesture);
      chess.move(san, { strict: true });
      expect(seenOn(pieces), san).toEqual(positionOf(chess));
    }
    expect(chess.isCheckmate()).toBe(true);
  });

  it('met les pièces exactement au même endroit après autant de pas, quel que soit le découpage du temps', () => {
    const gestures = readPgn(specialMoves).plies.flatMap((ply) => ply.gestures);
    const placesAfter = (total: number, frameSeconds: number) => {
      const pieces = createPieces(positionOf(new Chess()));
      const clock = new StepClock();
      const waiting = [...gestures];
      let taken = 0;
      let done = true;
      while (taken < total) {
        for (let left = clock.take(frameSeconds); left > 0 && taken < total; left -= 1) {
          const next = done ? waiting.shift() : undefined;
          if (next) pieces.begin(next);
          done = pieces.step();
          taken += 1;
        }
      }
      return pieces.children.map(({ name, position, scale }) => [name, ...position, ...scale]);
    };

    for (const total of [1, 100, 1234, 5000]) {
      const reference = placesAfter(total, STEP_SECONDS);
      for (const frameSeconds of [1 / 144, 1 / 60, 1 / 24, 0.3]) {
        expect(placesAfter(total, frameSeconds)).toEqual(reference);
      }
    }
  });

  it('ne fait passer une pièce à travers aucune autre, de toute la partie de test', () => {
    const game = readPgn(specialMoves);
    const pieces = createPieces(game.start);
    const size = new Map<PieceMesh['geometry'], { radius: number; height: number }>();
    const sizeOf = (mesh: PieceMesh) => {
      const known = size.get(mesh.geometry) ?? { radius: radiusOf(mesh), height: heightOf(mesh) };
      size.set(mesh.geometry, known);
      return known;
    };
    const overlaps = new Set<string>();
    let flownOver = 0;

    for (const { san, gestures } of game.plies) {
      for (const gesture of gestures) {
        const before = new Map(meshesOf(pieces).map((mesh) => [mesh, mesh.position.clone()]));
        perform(pieces, gesture, () => {
          const carried = meshesOf(pieces).find((mesh) => !before.get(mesh)?.equals(mesh.position));
          if (!carried) return;
          for (const other of meshesOf(pieces)) {
            if (other === carried) continue;
            const { x, z } = other.position.clone().sub(carried.position);
            if (Math.hypot(x, z) >= sizeOf(carried).radius + sizeOf(other).radius) continue;
            flownOver += 1;
            const top = other.position.y + sizeOf(other).height;
            if (carried.position.y < top) overlaps.add(`${san} : ${carried.name}, ${other.name}`);
          }
        });
      }
    }

    expect(flownOver).toBeGreaterThan(100);
    expect([...overlaps]).toEqual([]);
  });

  it.each(EXAMPLES)('ne touche rien, et ne survole que ce qui lui barre le chemin, de toute la partie : $name', ({ pgn }) => {
    const game = readPgn(pgn);
    const pieces = createPieces(game.start);
    const radii = new Map(meshesOf(pieces).map((mesh) => [mesh.geometry, radiusOf(mesh)]));
    const heights = new Map(meshesOf(pieces).map((mesh) => [mesh.geometry, heightOf(mesh)]));
    const touched = new Set<string>();
    const high = new Set<string>();

    for (const { san, gestures } of game.plies) {
      for (const gesture of gestures) {
        const all = [...meshesOf(pieces), ...pieces.aside.children] as PieceMesh[];
        const others = new Map(all.map((mesh) => [mesh, mesh.position.clone()]));
        pieces.begin(gesture);
        const steps = [];
        let carried: PieceMesh | undefined;
        do {
          carried ??= meshesOf(pieces).find((mesh) => !others.get(mesh)?.equals(mesh.position));
          if (carried) steps.push(carried.position.clone());
        } while (!pieces.step());
        if (!carried) throw new Error(`rien ne bouge : ${san}`);
        others.delete(carried);

        const radius = radii.get(carried.geometry) ?? NaN;
        let overAnother = false;
        for (const [other, at] of others) {
          const reach = radius + (radii.get(other.geometry) ?? NaN);
          const top = at.y + (heights.get(other.geometry) ?? NaN);
          for (const { x, y, z } of steps) {
            if (Math.hypot(x - at.x, z - at.z) >= reach) continue;
            overAnother = true;
            if (y < top) touched.add(`${san} : ${carried.name}, ${other.name}`);
          }
        }
        const board = BOARD_SIDE / 2 + radius;
        if (steps.some(({ x, y, z }) => Math.max(Math.abs(x), Math.abs(z)) < board && y < BOARD.thickness - 1e-9)) {
          touched.add(`${san} : ${carried.name}, échiquier`);
        }
        const rise = Math.max(...steps.map(({ y }) => y)) - BOARD.thickness;
        if (gesture.kind === 'move' && !overAnother && rise > 0.01) high.add(`${san} : ${carried.name}`);
      }
    }

    expect([...touched]).toEqual([]);
    expect([...high]).toEqual([]);
  });

  it('dit la fin d’un geste une seule fois, au pas qui pose la pièce', () => {
    const pieces = fenPieces('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1');
    const pawn = meshesOf(pieces).find(({ piece }) => piece.type === 'p');
    pieces.begin({ kind: 'move', from: 'e2', to: 'e4' });
    const signals: boolean[] = [];
    while (signals.at(-1) !== true) {
      expect(pawn?.position).not.toEqual(squareCenter('e4'));
      signals.push(pieces.step());
    }

    expect(pawn?.position).toEqual(squareCenter('e4'));
    expect(signals.filter(Boolean)).toHaveLength(1);
    // Une main fait ce geste en une demi-seconde environ.
    expect(signals.length * STEP_SECONDS).toBeGreaterThan(0.4);
    expect(signals.length * STEP_SECONDS).toBeLessThan(0.8);
    expect(pieces.step()).toBe(false);
  });

  it('soulève à peine une pièce que rien ne gêne, et haut celle qui en survole une', () => {
    const highest = (fen: string, gesture: Gesture) => {
      const pieces = fenPieces(fen);
      const heights: number[] = [];
      perform(pieces, gesture, () => {
        heights.push(...pieces.children.map(({ position }) => position.y));
      });
      return Math.max(...heights) - BOARD.thickness;
    };
    const move = (from: Square, to: Square): Gesture => ({ kind: 'move', from, to });
    const low = {
      'une tour seule': highest('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', move('a1', 'c1')),
      'une tour le long de pions': highest('4k3/8/8/8/8/8/P1P5/R3K3 w - - 0 1', move('a1', 'c1')),
      'un fou entre deux pions': highest('4k3/8/8/8/8/4P3/3P4/K4B2 w - - 0 1', move('f1', 'c4')),
      'un roi entre un pion et un fou': highest('4k3/8/8/8/8/8/4P3/4KB2 w - - 0 1', move('e1', 'f2')),
      'une dame entre deux cavaliers': highest('4k3/8/8/8/8/2N5/1N6/3QK3 w - - 0 1', move('d1', 'b3')),
      'un cavalier que rien n’entoure': highest('4k3/8/8/8/8/8/8/4K1N1 w - - 0 1', move('g1', 'f3')),
    };
    const overKing = highest('4k3/8/8/8/8/8/8/5RKR w - - 0 1', move('h1', 'e1'));
    const overPawns = highest(new Chess().fen(), move('g1', 'f3'));

    for (const [name, height] of Object.entries(low)) {
      expect(height, name).toBeGreaterThan(0.005);
      expect(height, name).toBeLessThan(0.01);
    }
    expect(overKing).toBeGreaterThan(0.0955);
    expect(overKing).toBeLessThan(0.11);
    expect(overPawns).toBeGreaterThan(0.045);
    expect(overPawns).toBeLessThan(0.06);
  });

  it.each([
    ['noire, à la droite des blancs', 'b', 1],
    ['blanche, à la droite des noirs', 'w', -1],
  ] as const)('pose une pièce prise sur la table, du côté de qui l’a prise, et l’y laisse : %s', (_, color, side) => {
    const pieces = createPieces(new Map([['d5', { color, type: 'q' }], ['e4', { color, type: 'n' }]]));
    createScene(pieces).updateMatrixWorld();
    const [queen, knight] = meshesOf(pieces);
    if (!queen || !knight) throw new Error('pièce absente');
    perform(pieces, { kind: 'remove', square: 'd5' }, () => {
      expect(queen.scale.toArray()).toEqual([1, 1, 1]);
    });
    perform(pieces, { kind: 'remove', square: 'e4' });

    expect(pieces.children).toEqual([]);
    expect(pieces.aside.children).toEqual([queen, knight]);
    for (const mesh of [queen, knight]) {
      const { x, y, z } = mesh.getWorldPosition(new Vector3());
      expect(y).toBe(TABLE.height);
      expect(x * side).toBeGreaterThan(BOARD_SIDE / 2);
      expect(z * side).toBeGreaterThan(0);
    }
  });

  it('fait entrer une pièce neuve depuis le côté, invisible au départ', () => {
    const pieces = new PieceSet();
    pieces.begin({ kind: 'place', square: 'h8', piece: { color: 'w', type: 'q' } });
    const [queen] = meshesOf(pieces);

    expect(queen?.name).toBe('white-queen');
    expect(queen?.scale.x).toBe(0);
    expect(queen?.position.x).toBeLessThan(-BOARD_SIDE / 2);
    while (!pieces.step());
    expect(queen?.scale.x).toBe(1);
    expect(queen?.position).toEqual(squareCenter('h8'));
  });

  it('remet en jeu la dame prise, quand un pion se promeut', () => {
    const pieces = createPieces(new Map([['d1', { color: 'w', type: 'q' }]]));
    const [queen] = meshesOf(pieces);
    perform(pieces, { kind: 'remove', square: 'd1' });
    perform(pieces, { kind: 'place', square: 'a8', piece: { color: 'w', type: 'q' } }, () => {
      expect(queen?.scale.x).toBe(1);
    });

    expect(pieces.children).toEqual([queen]);
    expect(pieces.aside.children).toEqual([]);
    expect(queen?.position).toEqual(squareCenter('a8'));
  });

  it('reprend une pièce là où elle attend, même après une place vide', () => {
    const pieces = createPieces(new Map(), { w: [undefined, { color: 'w', type: 'n' }], b: [] });
    pieces.begin({ kind: 'place', square: 'b8', piece: { color: 'w', type: 'n' } });

    expect(meshesOf(pieces).map(({ position }) => position)).toEqual([asidePlace('w', 1)]);
  });

  it('montre la même table en sautant dans une partie qu’en la jouant, une place vide comprise', () => {
    const start = '4k3/PP6/8/8/8/8/3r4/K1NQ4 b - - 0 1';
    const game = readPgn(`[SetUp "1"]\n[FEN "${start}"]\n\n1... Rxd1 2. Kb2 Rxc1 3. a8=Q+ Kd7 4. b8=N+ Ke7 *`);
    const pieces = createPieces(game.start);
    for (const [index, { san, gestures }] of game.plies.entries()) {
      for (const gesture of gestures) perform(pieces, gesture);
      const jumped = createPieces(positionAfter(game, index + 1), asideAfter(game, index + 1));
      expect(laidAside(jumped), san).toEqual(laidAside(pieces));
    }

    expect(namesOf(pieces)).toEqual(['white-pawn', 'white-pawn']);
  });

  it('pose doucement sur la table une pièce prise, sans la laisser tomber', () => {
    const pieces = fenPieces('4k3/8/8/8/7p/8/8/4K3 w - - 0 1');
    const pawn = meshesOf(pieces).find(({ piece }) => piece.type === 'p');
    const heights: number[] = [];
    perform(pieces, { kind: 'remove', square: 'h4' }, () => {
      heights.push(pawn?.position.y ?? NaN);
    });
    const drops = heights.slice(1).map((height, index) => Math.abs(height - (heights[index] ?? NaN)));

    expect(heights.at(-1)).toBe(0);
    expect(Math.max(...drops)).toBeLessThan(0.002);
  });

  it('garde à côté de l’échiquier les pièces qui manquent à chess.js, en avant comme en arrière', () => {
    const game = readPgn(specialMoves);
    const pieces = createPieces(game.start);
    const chess = new Chess();
    const missing = [missingFrom(chess)];
    const played = [laidAside(pieces)];
    for (const { san, gestures } of game.plies) {
      for (const gesture of gestures) perform(pieces, gesture);
      chess.move(san);
      missing.push(missingFrom(chess));
      expect(namesOf(pieces), san).toEqual(missing.at(-1));
      played.push(laidAside(pieces));
    }
    expect(missing.at(-1)).toHaveLength(6);

    for (let plies = game.plies.length; plies >= 0; plies -= 1) {
      pieces.show(positionAfter(game, plies), asideAfter(game, plies));
      expect(namesOf(pieces)).toEqual(missing[plies]);
      expect(laidAside(pieces)).toEqual(played[plies]);
    }
  });

  it('montre d’un coup une autre position, même au milieu d’un geste', () => {
    const pieces = createPieces(positionOf(new Chess()));
    createScene(pieces).updateMatrixWorld();
    pieces.begin({ kind: 'move', from: 'e2', to: 'e4' });
    for (let step = 0; step < 50; step += 1) pieces.step();
    const other = positionOf(new Chess('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'));
    pieces.show(other);

    expect(seenOn(pieces)).toEqual(other);
    expect(pieces.step()).toBe(false);
    perform(pieces, { kind: 'move', from: 'e2', to: 'e4' });
    expect(() => {
      pieces.begin({ kind: 'remove', square: 'd1' });
    }).toThrow('d1');
  });

  it.each([
    ['retirer d’une case vide', { kind: 'remove', square: 'e4' }, 'e4'],
    ['déplacer depuis une case vide', { kind: 'move', from: 'e4', to: 'e5' }, 'e4'],
    ['déplacer vers une case occupée', { kind: 'move', from: 'e2', to: 'd2' }, 'd2'],
    ['poser sur une case occupée', { kind: 'place', square: 'e2', piece: { color: 'w', type: 'q' } }, 'e2'],
  ] as const)('refuse un geste impossible, sans rien changer : %s', (_, gesture, square) => {
    const pieces = createPieces(positionOf(new Chess()));
    createScene(pieces).updateMatrixWorld();

    expect(() => {
      pieces.begin(gesture);
    }).toThrow(new RegExp(`geste impossible.*${square}`));
    expect(seenOn(pieces)).toEqual(positionOf(new Chess()));
    expect(perform(pieces, { kind: 'move', from: 'e2', to: 'e4' })).toBeGreaterThan(1);
  });

  it('refuse un geste tant que le précédent n’est pas fini', () => {
    const pieces = createPieces(positionOf(new Chess()));
    pieces.begin({ kind: 'move', from: 'e2', to: 'e4' });
    pieces.step();

    expect(() => {
      pieces.begin({ kind: 'move', from: 'e7', to: 'e5' });
    }).toThrow('un autre est en cours');
  });
});

/**
 * Joue ces gestes en entier, chacun annonçant le suivant, et rend la place de tous à
 * chaque pas, et le pas où finit chaque geste.
 */
function film(pieces: PieceSet, gestures: readonly Gesture[], eachStep?: () => void) {
  const all = [...pieces.children, ...pieces.aside.children].filter((child) => child instanceof PieceMesh);
  const places = () => new Map(all.map((mesh) => [mesh, mesh.position.clone()]));
  const steps = [places()];
  const ends = gestures.map((gesture, index) => {
    pieces.begin(gesture, gestures[index + 1]);
    const last = steps.length + 10_000;
    for (let done = false; !done; ) {
      if (steps.length > last) throw new Error('le geste ne finit pas');
      done = pieces.step();
      steps.push(places());
      eachStep?.();
    }
    return steps.length - 1;
  });
  return { steps, ends };
}

/** Joue une prise en entier, et dit quelle pièce prend l'autre, et quand celle-ci s'en va. */
function capture(pieces: PieceSet, [remove, move]: readonly Gesture[]) {
  if (remove?.kind !== 'remove' || move?.kind !== 'move') throw new Error('ce n’est pas une prise');
  const at = (square: Square) => {
    const mesh = meshesOf(pieces).find(({ position }) => position.equals(squareCenter(square)));
    if (!mesh) throw new Error(`aucune pièce en ${square}`);
    return mesh;
  };
  const taker = at(move.from);
  const taken = at(remove.square);
  const { steps, ends: [leaves] } = film(pieces, [remove, move]);
  return { taker, taken, steps, leaves };
}

/** Les pas où cette pièce bouge, comptés à partir de 1. */
function movingSteps(steps: Map<PieceMesh, Vector3>[], mesh: PieceMesh): number[] {
  return steps.flatMap((places, step) => {
    const before = steps[step - 1]?.get(mesh);
    return before && !places.get(mesh)?.equals(before) ? [step] : [];
  });
}

/** Les pièces, et l'échiquier, que touchent celles qui bougent. */
function touchedBy({ steps }: Pick<ReturnType<typeof film>, 'steps'>): string[] {
  const touched = new Set<string>();
  const moving = [...(steps[0]?.keys() ?? [])].filter((mesh) => movingSteps(steps, mesh).length > 0);
  for (const places of steps) {
    for (const mesh of moving) {
      const at = places.get(mesh) ?? new Vector3(NaN);
      const { radius, height } = extentOf(mesh);
      const overBoard = Math.max(Math.abs(at.x), Math.abs(at.z)) < BOARD_SIDE / 2 + radius;
      if (overBoard && at.y < BOARD.thickness - 1e-9) touched.add(`${mesh.name}, échiquier`);
      for (const [other, otherAt] of places) {
        const size = extentOf(other);
        if (other === mesh || Math.hypot(at.x - otherAt.x, at.z - otherAt.z) >= radius + size.radius) continue;
        if (at.y < otherAt.y + size.height && otherAt.y < at.y + height) touched.add(`${mesh.name}, ${other.name}`);
      }
    }
  }
  return [...touched];
}

/** Le pas où cette pièce est à un centimètre de son départ : on voit qu'elle a bougé. */
function movedAt(steps: Map<PieceMesh, Vector3>[], mesh: PieceMesh): number {
  const start = steps[0]?.get(mesh) ?? new Vector3(NaN);
  return steps.findIndex((places) => (places.get(mesh)?.distanceTo(start) ?? 0) >= 0.01);
}

// Des pièces voisines, ou presque, dont l'une vient droit sur l'autre : aucun départ ne
// laisse celle qui prend bouger la première. Les deux partent alors ensemble.
const TOGETHER = ['Qxa1+', 'Bxb5+', 'Rxd7'];

describe('une prise', () => {
  it.each(EXAMPLES)('se mène d’un seul mouvement, la pièce qui prend d’abord, sans que rien se touche : $name', ({ pgn }) => {
    const game = readPgn(pgn);
    const pieces = createPieces(game.start);
    let captures = 0;
    for (const { san, gestures } of game.plies) {
      if (!san.includes('x')) {
        for (const gesture of gestures) perform(pieces, gesture);
        continue;
      }
      captures += 1;
      const played = capture(pieces, gestures);
      const taking = movingSteps(played.steps, played.taker);
      const leaving = movingSteps(played.steps, played.taken);
      const [departure = NaN] = leaving;

      // Ni l'une ni l'autre ne s'arrête en chemin, et l'une part avant que l'autre se pose.
      expect(taking, san).toEqual(taking.map((_, index) => index + 1));
      expect(leaving, san).toEqual(leaving.map((_, index) => departure + index));
      expect(departure, san).toBeGreaterThan(1);
      // Et cela se voit ; sinon, à moins d'un vingtième de seconde près.
      const lead = movedAt(played.steps, played.taken) - movedAt(played.steps, played.taker);
      expect(lead * STEP_SECONDS, san).toBeGreaterThanOrEqual(TOGETHER.includes(san) ? -0.05 : 0);
      expect(departure, san).toBeLessThan(taking.length);
      expect(played.leaves, san).toBe(departure);
      expect(played.steps, san).toHaveLength(1 + Math.max(taking.length, departure + leaving.length - 1));
      expect(touchedBy(played), san).toEqual([]);
      for (const gesture of gestures.slice(2)) perform(pieces, gesture);
    }
    expect(captures).toBeGreaterThan(4);
  });

  it.each([
    ['une dame dans un coin', 'w', 'a8', 'q', 47],
    ['un pion au milieu', 'w', 'd4', 'p', 70],
    ['un cavalier au milieu, pris par les noirs', 'b', 'e5', 'n', 70],
  ] as const)('ne fait rien se toucher, d’où que vienne la pièce qui prend : %s', (_, color, square, taken, ways) => {
    const pieces = new PieceSet();
    const touched: string[] = [];
    let captures = 0;
    for (const type of ['n', 'b', 'r', 'q', 'k'] as const) {
      const reach = new Chess();
      reach.clear();
      reach.put({ type, color }, square);
      for (const from of SQUARES.filter((name) => name !== square && reach.isAttacked(name, color))) {
        pieces.show(
          new Map<Square, Piece>([
            [from, { type, color }],
            [square, { type: taken, color: color === 'w' ? 'b' : 'w' }],
          ]),
        );
        const played = capture(pieces, [{ kind: 'remove', square }, { kind: 'move', from, to: square }]);
        touched.push(...touchedBy(played).map((pair) => `${type}${from} : ${pair}`));
        captures += 1;
      }
    }

    expect(captures).toBe(ways);
    expect(touched).toEqual([]);
  });

  it('laisse la pièce prise au ras de l’échiquier, sauf si l’autre vient droit sur elle', () => {
    const highest = (from: Square) => {
      const pieces = createPieces(
        new Map<Square, Piece>([[from, { type: 'r', color: 'w' }], ['d4', { type: 'p', color: 'b' }]]),
      );
      const { taken, steps } = capture(pieces, [{ kind: 'remove', square: 'd4' }, { kind: 'move', from, to: 'd4' }]);
      return Math.max(...steps.map((places) => places.get(taken)?.y ?? NaN)) - BOARD.thickness;
    };

    // Les pièces que prennent les blancs sortent à leur droite.
    for (const from of ['a4', 'd1', 'd8'] as const) expect(highest(from), from).toBeLessThan(0.02);
    for (const from of ['e4', 'h4'] as const) {
      expect(highest(from), from).toBeGreaterThan(0.05);
      expect(highest(from), from).toBeLessThan(0.09);
    }
  });

  it('laisse toutes les pièces posées, coup par coup, quand la lecture s’arrête', () => {
    const game = readPgn(specialMoves);
    const pieces = new PieceSet();
    createScene(pieces).updateMatrixWorld();
    const playback = new Playback(pieces, game);
    for (const [index, { san }] of game.plies.entries()) {
      playback.next();
      while (playback.moving) playback.advance(1 / 60);

      expect(seenOn(pieces), san).toEqual(positionAfter(game, index + 1));
      const jumped = createPieces(positionAfter(game, index + 1), asideAfter(game, index + 1));
      expect(laidAside(pieces), san).toEqual(laidAside(jumped));
    }
  });

  it('s’abandonne en chemin comme tout autre geste', () => {
    const pieces = createPieces(positionOf(new Chess()));
    createScene(pieces).updateMatrixWorld();
    const [remove, move] = [{ kind: 'remove', square: 'e7' }, { kind: 'move', from: 'e2', to: 'e7' }] as const;
    pieces.begin(remove, move);
    for (let step = 0; step < 20; step += 1) pieces.step();
    pieces.show(positionOf(new Chess()));

    expect(pieces.step()).toBe(false);
    expect(seenOn(pieces)).toEqual(positionOf(new Chess()));
    perform(pieces, remove);
    expect(perform(pieces, move)).toBeGreaterThan(1);
  });

  it('ne laisse commencer que le geste annoncé, tant qu’elle dure', () => {
    const pieces = createPieces(positionOf(new Chess()));
    const move: Gesture = { kind: 'move', from: 'e2', to: 'e7' };
    pieces.begin({ kind: 'remove', square: 'e7' }, move);
    while (!pieces.step());

    expect(() => {
      pieces.begin({ kind: 'move', from: 'd2', to: 'd4' });
    }).toThrow('un autre est en cours');
    expect(perform(pieces, move)).toBeGreaterThan(1);
    expect(perform(pieces, { kind: 'move', from: 'd2', to: 'd4' })).toBeGreaterThan(1);
  });

  it.each([
    ['rien à prendre', 'e4', 'e2', 'e4', 'e4'],
    ['rien pour prendre', 'e7', 'e4', 'e7', 'e4'],
    ['la pièce prise elle-même', 'e7', 'e7', 'e5', 'e7'],
    ['une troisième pièce à l’arrivée', 'e7', 'e2', 'd7', 'd7'],
  ] as const)('refuse une prise impossible, sans rien changer : %s', (_, square, from, to, wrong) => {
    const pieces = createPieces(positionOf(new Chess()));
    createScene(pieces).updateMatrixWorld();

    expect(() => {
      pieces.begin({ kind: 'remove', square }, { kind: 'move', from, to });
    }).toThrow(new RegExp(`geste impossible.*${wrong}`));
    expect(seenOn(pieces)).toEqual(positionOf(new Chess()));
    expect(perform(pieces, { kind: 'remove', square: 'e7' })).toBeGreaterThan(1);
    expect(perform(pieces, { kind: 'move', from: 'e2', to: 'e7' })).toBeGreaterThan(1);
  });
});

/** Le cadre de l'échiquier tient dans cette distance à son milieu, de chaque côté. */
const EDGE = BOARD_SIDE / 2 + 1e-9;

describe('la main', () => {
  const [take, land] = [{ kind: 'remove', square: 'd4' }, { kind: 'move', from: 'e4', to: 'd4' }] as const;
  /** Une pièce blanche à côté d'une dame : pour la prendre, elle vient droit sur elle. */
  const facing = (type: 'r' | 'q' | 'k') =>
    new Map<Square, Piece>([['e4', { type, color: 'w' }], ['d4', { type: 'q', color: 'b' }]]);

  it('mène jusqu’au bout la prise qu’elle a commencée, et change au geste suivant', () => {
    const [kept, changed] = [createPieces(facing('r')), createPieces(facing('r'))];
    const { steps } = film(kept, [take, land]);
    const slow = film(changed, [take, land], () => {
      changed.hand = { clearance: 20, handling: 1, travel: 0.5 };
    }).steps;
    const placesOf = (places: Map<PieceMesh, Vector3>[]) => places.map((each) => [...each.values()]);

    expect(placesOf(slow)).toEqual(placesOf(steps));
    const back: Gesture = { kind: 'move', from: 'd4', to: 'e4' };
    // Une case de 5,5 cm, et deux fois la hauteur : 0,45 seconde, puis 1,27.
    expect(perform(kept, back) * STEP_SECONDS).toBeCloseTo(0.35 + 1.4 * (0.055 + 0.016), 1);
    expect(perform(changed, back) * STEP_SECONDS).toBeCloseTo(1 + 2.8 * (0.055 + 0.04), 1);
  });

  const ends = (name: keyof Hand) => HAND_LIMITS[name].slice(0, 2);
  const corners: Hand[] = ends('clearance').flatMap((clearance) =>
    ends('handling').flatMap((handling) => ends('travel').map((travel) => ({ clearance, handling, travel }))),
  );

  const pieces = new PieceSet();
  const crowdFen = (turn: Color) => `r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R ${turn} KQkq - 0 1`;
  const crowd = positionOf(new Chess(crowdFen('w')));

  // Les prises les plus serrées, un roque et un cavalier au milieu d'autres pièces.
  it.each(corners)('ne fait rien se toucher, réglée à ses bornes : %j', (hand) => {
    pieces.hand = hand;
    for (const type of ['r', 'q', 'k'] as const) {
      pieces.show(facing(type));
      expect(touchedBy(film(pieces, [take, land])), type).toEqual([]);
    }

    pieces.show(crowd);
    const crowded = film(pieces, [
      { kind: 'move', from: 'e1', to: 'g1' },
      { kind: 'move', from: 'h1', to: 'f1' },
      { kind: 'move', from: 'b6', to: 'c8' },
      { kind: 'remove', square: 'f6' },
      { kind: 'move', from: 'f3', to: 'f6' },
    ]);
    expect(touchedBy(crowded)).toEqual([]);

    pieces.show(positionOf(new Chess('4k3/8/8/8/8/8/8/5RKR w - - 0 1')));
    const over = film(pieces, [{ kind: 'move', from: 'h1', to: 'e1' }]);
    const highest = Math.max(...over.steps.flatMap((places) => [...places.values()].map(({ y }) => y)));

    expect(touchedBy(over)).toEqual([]);
    // Une tour qui survole un roi passe au-dessus de lui, de cette hauteur.
    expect(highest - BOARD.thickness - extentOf(find('white-king')).height).toBeCloseTo(hand.clearance / 1000, 3);
  });

  it('ne fait contourner qu’un roi : la tour survole tout droit une autre pièce', () => {
    pieces.hand = HAND;
    pieces.show(new Map<Square, Piece>([['h1', { type: 'r', color: 'w' }], ['g1', { type: 'q', color: 'w' }]]));
    const [rook, queen] = meshesOf(pieces);
    if (!rook || !queen) throw new Error('pièce absente');
    const places = film(pieces, [{ kind: 'move', from: 'h1', to: 'f1' }]).steps.map((at) => at.get(rook));

    expect(new Set(places.map((at) => at?.z.toFixed(9)))).toEqual(new Set([squareCenter('g1').z.toFixed(9)]));
    expect(Math.max(...places.map((at) => at?.y ?? NaN))).toBeGreaterThan(BOARD.thickness + extentOf(queen).height);
  });

  it.each([
    ['petit roque blanc', 'w', 'O-O'],
    ['grand roque blanc', 'w', 'O-O-O'],
    ['petit roque noir', 'b', 'O-O'],
    ['grand roque noir', 'b', 'O-O-O'],
  ] as const)('mène la tour derrière son roi, au ras de l’échiquier et sans en sortir : %s', (_, turn, san) => {
    const gestures = gesturesOf(new Chess(crowdFen(turn)).move(san));
    for (const hand of [HAND, ...corners]) {
      pieces.hand = hand;
      pieces.show(positionOf(new Chess(crowdFen(turn))));
      const played = film(pieces, gestures);
      const { steps, ends: [kingLands = NaN] } = played;
      const moving = [...(steps[0]?.keys() ?? [])].filter((mesh) => movingSteps(steps, mesh).length > 0);
      const [king, rook] = ['k', 'r'].map((type) => moving.find(({ piece }) => piece.type === type));
      if (!king || !rook) throw new Error('ce n’est pas un roque');
      const { radius } = extentOf(rook);
      const places = steps.slice(kingLands).map((at) => at.get(rook) ?? new Vector3(NaN));
      const besideKing = places.map(({ x, z }) => Math.hypot(x - king.position.x, z - king.position.z));

      expect(moving).toHaveLength(2);
      expect(touchedBy(played)).toEqual([]);
      // Le roi se pose, puis la tour part.
      expect(movingSteps(steps, king).at(-1)).toBe(kingLands);
      expect(movingSteps(steps, rook)[0]).toBe(kingLands + 1);
      expect(Math.max(...places.map(({ y }) => y)) - BOARD.thickness).toBeCloseTo(hand.clearance / 1000, 4);
      expect(Math.max(...places.flatMap(({ x, z }) => [Math.abs(x), Math.abs(z)])) + radius).toBeLessThan(BOARD_SIDE / 2);
      expect(Math.min(...besideKing) - radius - extentOf(king).radius).toBeCloseTo(0.003, 4);
    }
  });
});

describe('une main qui mène les pièces', () => {
  const taking = '4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1';
  const gestures: [Gesture, Gesture] = [{ kind: 'remove', square: 'd5' }, { kind: 'move', from: 'e4', to: 'd5' }];

  /** Mène cette prise d'une seule main, et montre chaque pas. */
  function take(pieces: PieceSet, [first, second]: [Gesture, Gesture], seen: (inAir: PieceMesh[]) => void): number {
    pieces.begin(first, second, true);
    let steps = 0;
    for (const begun of [first, second]) {
      if (begun === second) {
        expect(pieces.leads(second)).toBe(true);
        pieces.begin(second);
      }
      for (let done = false; !done; steps += 1) {
        done = pieces.step();
        seen(pieces.inAir);
      }
    }
    expect(pieces.leads(second)).toBe(false);
    return steps;
  }

  it('pose la pièce qui prend, puis emporte l’autre, qui n’a bougé que tout près d’elle', () => {
    const pieces = fenPieces(taking);
    const [taker, taken] = ['white-pawn', 'black-queen'].map((name) => meshesOf(pieces).find((mesh) => mesh.name === name));
    if (!taker || !taken) throw new Error('pièce absente');
    const home = squareCenter('d5');
    let landed = false;
    let furthest = 0;
    let early = 0;
    take(pieces, gestures, (inAir) => {
      expect(inAir[0]).toBe(landed || inAir.length === 1 ? inAir[0] : taker);
      if (!inAir.includes(taker)) landed = true;
      if (!landed) furthest = Math.max(furthest, Math.hypot(taken.position.x - home.x, taken.position.z - home.z));
      if (taken.position.distanceTo(home) > 0.001 && !landed) {
        early = Math.max(early, Math.hypot(taker.position.x - home.x, taker.position.z - home.z));
      }
    });

    expect(taker.position).toEqual(home);
    expect(pieces.aside.children).toEqual([taken]);
    // Écartée tout contre l'autre, et pas avant que les doigts puissent l'atteindre.
    expect(furthest).toBeGreaterThan(0.03);
    expect(furthest).toBeLessThan(0.05);
    expect(early).toBeLessThan(0.055);
  });

  it('range la pièce prise du côté des derniers doigts de qui prend', () => {
    const side = (fen: string, pair: [Gesture, Gesture], name: string) => {
      const pieces = fenPieces(fen);
      const taken = meshesOf(pieces).find((mesh) => mesh.name === name);
      const from = taken?.position.clone() ?? new Vector3();
      let aside = 0;
      take(pieces, pair, (inAir) => {
        if (inAir.length === 2) aside = (taken?.position.x ?? 0) - from.x;
      });
      return aside;
    };

    expect(side('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', [gestures[0], { kind: 'move', from: 'd1', to: 'd5' }], 'black-queen')).toBeGreaterThan(0.03);
    expect(side('3rk3/8/8/3Q4/8/8/8/4K3 b - - 0 1', [gestures[0], { kind: 'move', from: 'd8', to: 'd5' }], 'white-queen')).toBeLessThan(-0.03);
  });

  it('laisse sur sa case le pion pris en passant, jusqu’à ce que l’autre soit posé', () => {
    const pieces = fenPieces('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
    const [taker, taken] = ['white-pawn', 'black-pawn'].map((name) => meshesOf(pieces).find((mesh) => mesh.name === name));
    if (!taker || !taken) throw new Error('pièce absente');
    take(pieces, [gestures[0], { kind: 'move', from: 'e5', to: 'd6' }], (inAir) => {
      if (inAir.includes(taker)) expect(taken.position).toEqual(squareCenter('d5'));
      // Rien à pousser : une pièce à la fois.
      expect(inAir.length).toBeLessThan(2);
      expect(pieces.pushing).toBe(false);
    });
    expect(taker.position).toEqual(squareCenter('d6'));
    expect(pieces.aside.children).toEqual([taken]);
  });

  it('ne laisse rien se toucher dans les prises de la partie de test', () => {
    const game = readPgn(specialMoves);
    game.plies.forEach(({ gestures: played }, index) => {
      const [first, second] = played;
      if (first?.kind !== 'remove' || second?.kind !== 'move') return;
      const pieces = createPieces(positionAfter(game, index), asideAfter(game, index));
      const steps: Map<PieceMesh, Vector3>[] = [];
      const all = [...meshesOf(pieces), ...pieces.aside.children.filter((child) => child instanceof PieceMesh)];
      take(pieces, [first, second], () => {
        steps.push(new Map(all.map((mesh) => [mesh, mesh.position.clone()])));
      });
      expect(touchedBy({ steps }), `demi-coup ${String(index + 1)}`).toEqual([]);
    });
  });

  it('ne prend pas en passant vers une case occupée', () => {
    const pieces = fenPieces('4k3/8/3n4/3pP3/8/8/8/4K3 w - - 0 1');
    expect(() => {
      pieces.begin(gestures[0], { kind: 'move', from: 'e5', to: 'd6' }, true);
    }).toThrow('geste impossible : d6 est occupée');
  });

  it('pousse deux fois plus vite si la main va deux fois plus vite', () => {
    const stepsAt = (travel: number) => {
      const pieces = fenPieces(taking);
      pieces.hand = { ...HAND, handling: 0, travel };
      pieces.begin(...gestures, true);
      const [taker] = pieces.inAir;
      return taker ? (pieces.momentsOf(taker, 2)[1]?.after ?? NaN) : NaN;
    };
    expect(stepsAt(1) / stepsAt(2)).toBeCloseTo(2, 1);
  });

  it('ne pousse jamais la pièce prise hors de l’échiquier, d’où que vienne l’autre', () => {
    let [pushes, outward] = [0, 0];
    for (const square of ['a1', 'a5', 'a8', 'd8', 'h8', 'h4', 'h1', 'e1'] as const) {
      const home = squareCenter(square);
      for (const from of SQUARES.filter((name) => Math.abs(squareCenter(name).distanceTo(home) - 2.3 * BOARD.squareSide) < 0.03)) {
        const pieces = createPieces(new Map<Square, Piece>([[from, { type: 'q', color: 'w' }], [square, { type: 'q', color: 'b' }]]));
        pieces.begin({ kind: 'remove', square }, { kind: 'move', from, to: square }, true);
        const [, taken] = pieces.inAir;
        if (!taken) continue;
        const end = pieces.routeOf(taken, 2)[1] ?? new Vector3(NaN);
        const reach = (at: Vector3) => Math.max(Math.abs(at.x), Math.abs(at.z)) + extentOf(taken).radius;
        expect(reach(end), `${from} prend en ${square}`).toBeLessThanOrEqual(EDGE);
        pushes += 1;
        if (reach(end) > reach(home) + 0.01) outward += 1;
      }
    }
    expect(pushes).toBeGreaterThan(30);
    // Souvent vers le bord : sans lui, elle irait plus loin.
    expect(outward).toBeGreaterThan(10);
  });

  it.each([
    ['d1', 'r'], ['a5', 'r'], ['h5', 'r'], ['b3', 'b'], ['f3', 'b'], ['g8', 'b'],
  ] as const)('ne pousse la pièce prise contre aucune de ses voisines : depuis %s', (from, type) => {
    const around = ['c4', 'd4', 'e4', 'c5', 'e5', 'c6', 'd6', 'e6'] as const;
    const line = squareCenter('d5').sub(squareCenter(from)).normalize();
    // Pas celle qui barrerait le chemin de qui prend.
    const beside = around.filter((name) => squareCenter(name).sub(squareCenter('d5')).normalize().dot(line) > -0.9);
    expect(beside).toHaveLength(7);
    for (const neighbour of beside) {
      const pieces = createPieces(
        new Map<Square, Piece>([
          [from, { type, color: 'w' }],
          ['d5', { type: 'q', color: 'b' }],
          [neighbour, { type: 'k', color: 'b' }],
        ]),
      );
      const all = meshesOf(pieces);
      const steps: Map<PieceMesh, Vector3>[] = [];
      take(pieces, [gestures[0], { kind: 'move', from, to: 'd5' }], () => {
        steps.push(new Map(all.map((mesh) => [mesh, mesh.position.clone()])));
      });
      expect(touchedBy({ steps }), neighbour).toEqual([]);
    }
  });

  it('écarte la pièce prise de la main aussi, où qu’elle soit, et dit ce qu’il en reste sinon', () => {
    const start = () => {
      const pieces = fenPieces(taking);
      expect(pieces.pushing).toBe(false);
      pieces.begin(...gestures, true);
      expect(pieces.pushing).toBe(true);
      return pieces;
    };
    const home = squareCenter('d5');
    // Une main imaginaire occupe tout un côté de la case, dès que la pièce qui prend arrive.
    const blocking = (side: 1 | -1) => (_: number, __: PieceMesh, at: Vector3) => Math.max(0, side * (at.x - home.x) - 0.01);
    for (const side of [1, -1] as const) {
      const pieces = start();
      const plan = pieces.sidestep(blocking(side));
      expect(plan.left).toBe(0);
      expect(side * (plan.carry.to.x - home.x)).toBeLessThan(0.0101);
      expect(plan.carry.to.distanceTo(home)).toBeGreaterThan(0.03);
      pieces.stepAside(plan);
      const taken = pieces.inAir[1];
      for (let step = 0; step < plan.delay; step += 1) pieces.step();
      expect(taken?.position).toEqual(home);
      for (let step = 0; step < 60; step += 1) pieces.step();
      expect(taken?.position.distanceTo(plan.carry.to)).toBeLessThan(0.001);
    }
    // Par petits bouts, le même plan : la main n'est regardée qu'une fois entre deux.
    const pieces = start();
    let [looked, most] = [0, 0];
    const search = pieces.seekSidestep((...asked) => {
      looked += 1;
      return blocking(1)(...asked);
    });
    let found = search.next();
    for (; !found.done; found = search.next()) {
      most = Math.max(most, looked);
      looked = 0;
    }
    expect(most).toBe(1);
    expect(found.value).toEqual(pieces.sidestep(blocking(1)));
    // Une main partout : rien ne va, et le plan le dit.
    expect(start().sidestep(() => 0.001).left).toBeGreaterThan(0);
    expect(() => fenPieces(taking).sidestep()).toThrow('aucune prise en cours');
  });

  it('n’a rien à écarter quand une seule pièce est en l’air, ou que deux mains les mènent', () => {
    const plan = { carry: { from: squareCenter('d5'), to: squareCenter('d4'), lift: 0, scaleFrom: 1 }, delay: 3, left: 0, leap: 0 };
    const alone = fenPieces(taking);
    alone.begin({ kind: 'move', from: 'd5', to: 'd1' });
    expect(() => alone.sidestep()).toThrow('aucune prise en cours');
    alone.stepAside(plan);
    expect(finishGesture(alone)).toBeGreaterThan(1);
    expect(meshesOf(alone).some(({ position }) => position.equals(squareCenter('d1')))).toBe(true);

    const both = fenPieces(taking);
    both.begin(...gestures);
    expect(both.sidestep().left).toBe(Infinity);
  });

  it('dit de chacune des deux pièces d’une prise où elle en est, et par où elle passe', () => {
    const pieces = fenPieces(taking);
    pieces.begin(...gestures, true);
    const [taker, taken] = pieces.inAir;
    if (!taker || !taken) throw new Error('rien ne se pousse');
    const [home, end] = pieces.routeOf(taken, 2);
    expect(home).toEqual(squareCenter('d5'));
    expect(end?.distanceTo(squareCenter('d5'))).toBeGreaterThan(0.03);
    expect(pieces.routeOf(taker, 2)).toEqual([squareCenter('e4'), squareCenter('d5')]);
    expect(pieces.momentOf(taken, 1e6)).toEqual({ after: 1e6, at: end, last: true });
    const [whole, pushed] = [taker, taken].map((mesh) => pieces.momentsOf(mesh, 2)[1]);
    expect(pushed).toMatchObject({ at: end, last: true });
    // Elle ne part qu'à la fin : son trajet est plus court.
    expect(pushed?.after).toBeLessThan(whole?.after ?? NaN);
    for (let step = 0; step < 5; step += 1) pieces.step();
    expect([pieces.shareOf(taker) > 0, pieces.shareOf(taken)]).toEqual([true, 0]);
  });

  it('pousse la pièce prise au ras de l’échiquier, dans le sens du coup, jusqu’à la reprendre', () => {
    // Un fou vient de b3 : la dame glisse vers le coin de sa case, sans se soulever.
    const pieces = fenPieces('4k3/8/8/3q4/8/1B6/8/4K3 w - - 0 1');
    const queen = meshesOf(pieces).find(({ name }) => name === 'black-queen');
    if (!queen) throw new Error('pièce absente');
    const home = squareCenter('d5');
    let gone = new Vector3();
    take(pieces, [gestures[0], { kind: 'move', from: 'b3', to: 'd5' }], (inAir) => {
      if (inAir.length < 2) return;
      expect(queen.position.y).toBeCloseTo(BOARD.thickness, 12);
      gone = queen.position.clone().sub(home);
    });
    expect(gone.length()).toBeGreaterThan(0.03);
    expect(gone.angleTo(home.clone().sub(squareCenter('b3')))).toBeLessThan(Math.PI / 3);
  });

  it('emporte d’abord la pièce prise si l’autre lui arrive par-dessus, puis revient la remplacer', () => {
    // Le cavalier de g5 passe par-dessus celui de f6, tout contre le pion qu'il prend.
    const fen = '4k3/8/4pn2/6N1/8/8/8/4K3 w - - 0 1';
    const pair: [Gesture, Gesture] = [{ kind: 'remove', square: 'e6' }, { kind: 'move', from: 'g5', to: 'e6' }];
    const pieces = fenPieces(fen);
    const [knight, pawn] = ['white-knight', 'black-pawn'].map((name) => meshesOf(pieces).find((mesh) => mesh.name === name));
    if (!knight || !pawn) throw new Error('pièce absente');
    const order: string[] = [];
    take(pieces, pair, (inAir) => {
      expect(inAir.length).toBeLessThan(2);
      expect(pieces.pushing).toBe(false);
      for (const { name } of inAir) if (order.at(-1) !== name) order.push(name);
      // Le cavalier ne bouge pas tant que le pion n'est pas posé à côté.
      if (inAir[0] === pawn) expect(knight.position).toEqual(squareCenter('g5'));
    });
    expect(order).toEqual(['black-pawn', 'white-knight']);
    expect(knight.position).toEqual(squareCenter('e6'));
    expect(pieces.aside.children).toEqual([pawn]);
    // Sans le cavalier de f6, il arrive au ras de l'échiquier, et pousse.
    const free = fenPieces(fen.replace('4pn2', '4p3'));
    free.begin(...pair, true);
    expect(free.pushing).toBe(true);
  });

  it('dit quelle part de son trajet a faite une pièce, maintenant ou plus tard', () => {
    const pieces = fenPieces(taking);
    const queen = meshesOf(pieces).find(({ name }) => name === 'black-queen');
    if (!queen) throw new Error('pièce absente');
    expect(pieces.shareOf(queen)).toBe(1);
    pieces.begin({ kind: 'move', from: 'd5', to: 'd1' });
    expect(pieces.shareOf(queen)).toBe(0);
    let steps = 0;
    for (let done = false; !done; steps += 1) done = pieces.step();
    expect(pieces.shareOf(queen)).toBe(1);

    pieces.begin({ kind: 'move', from: 'd1', to: 'd5' });
    expect(pieces.shareOf(queen, steps / 4)).toBeCloseTo(0.25, 9);
    expect(pieces.shareOf(queen, 2 * steps)).toBe(1);
    expect(pieces.shareOf(queen, -1)).toBe(0);
    pieces.step();
    expect(pieces.shareOf(queen)).toBeCloseTo(1 / steps, 9);
  });

  it('fait partir la pièce prise avant que la main ne l’atteigne', () => {
    const pieces = fenPieces(taking);
    pieces.begin(...gestures, true);
    const [taker] = pieces.inAir;
    if (!taker) throw new Error('rien en l’air');
    const home = squareCenter('d5');
    const latest = pieces.sidestep().delay;
    // Des doigts qui devancent de trois centimètres la pièce qu'ils portent.
    const reaching = (step: number, _: PieceMesh, at: Vector3) =>
      Math.max(0, 0.05 - pieces.momentOf(taker, step).at.distanceTo(at));
    const { delay, left } = pieces.sidestep(reaching);
    expect(left).toBe(0);
    expect(delay).toBeLessThan(latest);
    expect(pieces.momentOf(taker, delay).at.distanceTo(home)).toBeGreaterThanOrEqual(0.05);
  });

  it('mène la tour qui roque plus loin de son roi, la place d’un doigt', () => {
    const closest = (byHand: boolean) => {
      const pieces = fenPieces('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
      perform(pieces, { kind: 'move', from: 'e1', to: 'g1' });
      const rook = meshesOf(pieces).find(({ name }) => name === 'white-rook');
      let distance = Infinity;
      pieces.begin({ kind: 'move', from: 'h1', to: 'f1' }, undefined, byHand);
      for (let done = false; !done; ) {
        done = pieces.step();
        distance = Math.min(distance, rook?.position.distanceTo(squareCenter('g1')) ?? 0);
      }
      return distance;
    };

    expect(closest(true) - closest(false)).toBeGreaterThan(0.013);
    expect(closest(true) - closest(false)).toBeLessThan(0.016);
  });

  it('lui fait contourner le roi d’encore un quart plus loin, du côté du bord, où les doigts passent entre les deux', () => {
    const behind = (byHand: boolean) => {
      const pieces = fenPieces('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
      perform(pieces, { kind: 'move', from: 'e1', to: 'g1' });
      const rook = meshesOf(pieces).find(({ name }) => name === 'white-rook');
      const { z: rank } = squareCenter('h1');
      let furthest = 0;
      pieces.begin({ kind: 'move', from: 'h1', to: 'f1' }, undefined, byHand);
      for (let done = false; !done; ) {
        done = pieces.step();
        furthest = Math.max(furthest, (rook?.position.z ?? NaN) - rank);
      }
      return furthest;
    };
    // Un doigt fait dix-huit millimètres, contre trois d'air sans main.
    expect(behind(true)).toBeCloseTo(1.25 * (behind(false) + 0.015), 3);
  });

  it('dit qui mène un geste : le camp de la pièce qui bouge, ou de celle qui prend', () => {
    const pieces = fenPieces(taking);
    expect(pieces.moverOf({ kind: 'move', from: 'e4', to: 'e5' })).toBe('w');
    expect(pieces.moverOf({ kind: 'move', from: 'd5', to: 'd4' })).toBe('b');
    expect(pieces.moverOf(...gestures)).toBe('w');
    expect(pieces.moverOf({ kind: 'remove', square: 'd5' })).toBe('b');
    expect(pieces.moverOf({ kind: 'remove', square: 'd5' }, { kind: 'place', square: 'd5', piece: { type: 'q', color: 'b' } })).toBe('b');
    expect(pieces.moverOf({ kind: 'place', square: 'a8', piece: { type: 'q', color: 'w' } })).toBe('w');
    expect(pieces.moverOf({ kind: 'move', from: 'a1', to: 'a2' })).toBeUndefined();
  });

  it('dit par où passera une pièce en l’air, et où elle est sinon', () => {
    const pieces = fenPieces(taking);
    const queen = meshesOf(pieces).find(({ name }) => name === 'black-queen');
    if (!queen) throw new Error('pièce absente');
    expect(pieces.routeOf(queen, 5)).toEqual([squareCenter('d5')]);
    pieces.begin({ kind: 'move', from: 'd5', to: 'd1' });
    const route = pieces.routeOf(queen, 5);

    expect(route).toHaveLength(5);
    expect(route[0]).toEqual(squareCenter('d5'));
    expect(route[4]).toEqual(squareCenter('d1'));
    expect(route[2]?.z).toBeCloseTo((squareCenter('d5').z + squareCenter('d1').z) / 2, 9);
  });

  it('dit où sera une pièce en l’air dans tant de pas, jusqu’à ce qu’elle soit arrivée', () => {
    const pieces = fenPieces(taking);
    const queen = meshesOf(pieces).find(({ name }) => name === 'black-queen');
    if (!queen) throw new Error('pièce absente');
    expect(pieces.momentOf(queen, 10)).toEqual({ after: 10, at: squareCenter('d5'), last: true });
    pieces.begin({ kind: 'move', from: 'd5', to: 'd1' });
    const moments = pieces.momentsOf(queen, 3);
    expect(moments.map(({ last }) => last)).toEqual([false, false, true]);
    expect(moments[0]?.at).toEqual(squareCenter('d5'));
    expect(moments[2]?.at).toEqual(squareCenter('d1'));
    expect(pieces.momentOf(queen, 1e6)).toMatchObject({ at: squareCenter('d1'), last: true });

    const { after = 0, at } = moments[1] ?? {};
    for (let step = 0; step < after; step += 1) pieces.step();
    expect(queen.position.distanceTo(at ?? new Vector3())).toBeLessThan(0.003);
  });

  it('dit d’une pièce posée qu’elle est arrivée, à tout instant', () => {
    const pieces = fenPieces(taking);
    const [mesh] = meshesOf(pieces);
    if (!mesh) throw new Error('pièce absente');
    const there = { after: 0, at: mesh.position.clone(), last: true };
    expect(pieces.momentsOf(mesh, 2)).toEqual([there, there]);
  });

  it('sent une pièce qu’on lui montre ailleurs, plus fine d’une marge négative, et rien de celle qui n’est pas encore là', () => {
    const pieces = fenPieces(taking);
    const queen = meshesOf(pieces).find(({ name }) => name === 'black-queen');
    if (!queen) throw new Error('pièce absente');
    const there = new Vector3(0.3, 0.1, 0.1);
    const inside = new Vector3(0.3, 0.14, 0.1);
    const depth = pieces.solid(queen, there, 0)(inside);
    expect(depth).toBeGreaterThan(0.004);
    expect(pieces.solid(queen, there, -0.002)(inside)).toBeCloseTo(depth - 0.002, 9);
    expect(pieces.solid(queen, queen.position, 0)(inside)).toBe(0);
    queen.scale.setScalar(0.5);
    expect(pieces.solid(queen, there, 0)(new Vector3(0.3, 0.12, 0.1))).toBeCloseTo(depth / 2, 3);
    queen.scale.setScalar(0);
    expect(pieces.solid(queen, there, 0)(inside)).toBe(0);
  });

  it('sent une pièce qui grandit comme la même en petit, tout autour', () => {
    const pieces = fenPieces('4k3/8/8/8/3N4/8/8/4K3 w - - 0 1');
    const knight = meshesOf(pieces).find(({ name }) => name === 'white-knight');
    if (!knight) throw new Error('pièce absente');
    const there = new Vector3(0.3, 0.1, 0.1);
    /** De combien un point, dit du pied de la pièce et tourné comme elle, y est enfoncé à cette taille. */
    const feel = (size: number, point: Vector3) => {
      knight.scale.setScalar(size);
      return pieces.solid(knight, there, 0)(point.clone().applyEuler(new Euler(0, knight.rotation.y, 0)).multiplyScalar(size).add(there));
    };
    let felt = 0;
    for (let turn = 0.5; turn < 32; turn += 1) {
      for (const [radius, height] of [[0.008, 0.01125], [0.012, 0.02125], [0.01, 0.03625], [0.014, 0.04125]] as const) {
        const point = new Vector3(radius, height, 0).applyEuler(new Euler(0, (turn * Math.PI) / 16, 0));
        const whole = feel(1, point);
        expect(feel(0.5, point)).toBeCloseTo(whole / 2, 9);
        felt += Number(whole > 0);
      }
    }
    // Sa tête en occupe un côté, et pas l'autre.
    expect(felt).toBeGreaterThan(40);
    expect(felt).toBeLessThan(120);
  });

  it('sent une pièce en entier, et la dit proche de qui la touche, sur chaque case et de chaque côté', () => {
    for (const square of SQUARES) {
      const pieces = createPieces(new Map<Square, Piece>([[square, { type: 'p', color: 'w' }]]));
      const { radius } = extentOf(find('white-pawn'));
      const solid = pieces.solids();
      const { x, y, z } = squareCenter(square);
      for (const [right, front] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const beside = (distance: number, height: number) => new Vector3(x + right * distance, y + height, z + front * distance);
        // Au plus large, tout en bas ; puis une boule d'une main, qui n'y entre que d'un millimètre.
        expect(solid(beside(radius - 0.002, 0.003)), square).toBeGreaterThan(0);
        expect(solid.near?.(beside(0.05 + radius - 0.001, 0.055), 0.05), square).toBe(true);
      }
      // Loin d'elle, au ras de l'échiquier, rien.
      const far = new Vector3(x > 0 ? x - 0.15 : x + 0.15, y + 0.011, z > 0 ? z - 0.15 : z + 0.15);
      expect(solid.near?.(far, 0.01), square).toBe(false);
      for (const along of [far.clone().setX(x), far.clone().setZ(z)]) expect(solid.near?.(along, 0.01), square).toBe(false);
    }
  });

  it('dit loin une boule posée sur une pièce, sur la pendule ou sur l’échiquier, et proche dès qu’elle s’y enfonce', () => {
    // Un pion voisin, bien plus bas, partage des cases de la table avec le roi.
    const pieces = createPieces(new Map<Square, Piece>([['e4', { type: 'k', color: 'w' }], ['d4', { type: 'p', color: 'w' }]]));
    pieces.obstacle = new TableClock();
    const [king] = meshesOf(pieces);
    if (!king) throw new Error('pièce absente');
    const { x, z } = king.position;
    const { height } = extentOf(king);
    for (const margin of [0, 0.003]) {
      const { near } = pieces.solids(margin);
      const edge = CLOCK.x - CLOCK.width / 2;
      const tops = [
        [x, z, king.position.y + height + margin],
        [CLOCK.x, CLOCK.z, CLOCK.height + margin],
        [0.1375, 0.1375, BOARD.thickness],
      ] as const;
      for (const [right, front, top] of tops) {
        expect(near?.(new Vector3(right, top + 0.02, front), 0.0199)).toBe(false);
        expect(near?.(new Vector3(right, top + 0.02, front), 0.0201)).toBe(true);
      }
      // Un point posé pile dessus n'y touche pas.
      expect(near?.(new Vector3(x, tops[0][2], z), 0)).toBe(false);
      // La marge élargit aussi la pendule.
      const beside = (gap: number) => near?.(new Vector3(edge - 0.02 - gap, 0.06, CLOCK.z), 0.02);
      expect([beside(margin - 0.001), beside(margin + 0.001)]).toEqual([true, false]);
    }
  });

  it('dit d’une seule pièce, à sa taille, si une boule la touche peut-être', () => {
    const pieces = createPieces(new Map<Square, Piece>([['e4', { type: 'k', color: 'w' }]]));
    const [king] = meshesOf(pieces);
    if (!king) throw new Error('pièce absente');
    king.scale.setScalar(0.5);
    const { near } = pieces.solid(king, new Vector3(0, 0.1, 0), 0.003);
    const top = 0.1 + 0.5 * (extentOf(king).height + 0.003);
    expect(near?.(new Vector3(0, top, 0), 0)).toBe(false);
    expect(near?.(new Vector3(0, top - 1e-6, 0), 0)).toBe(true);
    // Aucune pièce ne s'étend à vingt-huit millimètres de son axe.
    expect(near?.(new Vector3(0.028, 0.1, 0), 0)).toBe(false);
    expect(near?.(new Vector3(0.0279, 0.1, 0), 0)).toBe(true);
  });

  it('sent aussi les pièces en l’air, là où elles sont à cet instant', () => {
    const pieces = fenPieces(taking);
    pieces.begin({ kind: 'move', from: 'd5', to: 'd1' });
    for (let step = 0; step < 60; step += 1) pieces.step();
    const [queen] = pieces.inAir;
    if (!queen) throw new Error('rien en l’air');
    const middle = queen.position.clone().add(new Vector3(0, 0.03, 0));
    expect(pieces.solids()(middle)).toBeGreaterThan(0.002);
    expect(pieces.solids(0, [queen])(middle)).toBe(0);
  });

  it('sent ce qu’elle toucherait : la table, l’échiquier, la pendule et les pièces, là où elles sont', () => {
    const game = readPgn(EXAMPLES[2]?.pgn ?? '');
    const pieces = createPieces(positionAfter(game, 20), asideAfter(game, 20));
    const depth = (x: number, y: number, z: number, margin?: number, but?: PieceMesh[]) =>
      pieces.solids(margin, but)(new Vector3(x, y, z));

    expect(depth(0.4, -0.004, 0.1)).toBeCloseTo(0.004, 9);
    expect(depth(0.549, -0.004, 0.1)).toBeCloseTo(0.001, 9);
    expect(depth(0.6, -0.004, 0)).toBe(0);
    expect(depth(0, -TABLE.topThickness - 0.001, 0)).toBe(0);
    expect(depth(0, -0.004, TABLE.depth / 2 - 0.001)).toBeCloseTo(0.001, 9);
    // Sur ses deux faces, rien encore.
    expect(depth(0, -TABLE.topThickness, 0)).toBe(0);
    expect(depth(0, 0, 0)).toBe(0);
    expect(depth(0.4, 0.001, -0.3)).toBe(0);
    expect(depth(0, BOARD.thickness - 0.002, 0)).toBeCloseTo(0.002, 9);
    expect(depth(BOARD_SIDE / 2 - 0.001, 0.005, 0)).toBeCloseTo(0.001, 9);

    // Chaque pièce, sur l'échiquier ou à côté : dedans à mi-hauteur, dehors juste au-dessus.
    const all = [...meshesOf(pieces), ...pieces.aside.children.filter((child) => child instanceof PieceMesh)];
    expect(all).toHaveLength(32);
    for (const mesh of all) {
      const { x, y, z } = mesh.position;
      const { height } = extentOf(mesh);
      expect(depth(x, y + height / 2, z), mesh.name).toBeGreaterThan(0.002);
      expect(depth(x, y + height / 2, z, 0, [mesh])).toBe(0);
      expect(depth(x, y + height + 0.001, z)).toBe(0);
      expect(depth(x, y + height + 0.001, z, 0.003)).toBeCloseTo(0.002, 6);
    }

    const at = [CLOCK.x, 0.04, CLOCK.z] as const;
    expect(depth(...at)).toBe(0);
    pieces.obstacle = new TableClock();
    expect(depth(...at)).toBeGreaterThan(0.01);
  });

  it('dit d’une boule si elle touche peut-être quelque chose, sans jamais en oublier', () => {
    const game = readPgn(EXAMPLES[2]?.pgn ?? '');
    const pieces = createPieces(positionAfter(game, 20), asideAfter(game, 20));
    pieces.obstacle = new TableClock();
    const [mesh] = pieces.children.filter((child) => child instanceof PieceMesh);
    if (!mesh) throw new Error('aucune pièce');
    const things = [pieces.solids(0.003), pieces.solid(mesh, mesh.position, -0.002)];
    const kept = [0, 0];
    // Des boules partout au-dessus de la table, de la taille d'une phalange ou d'une main.
    for (let index = 0; index < 3000; index += 1) {
      const some = (factor: number) => (index * factor) % 1;
      const center = new Vector3(1.1 * (some(0.618034) - 0.5), 0.11 * some(0.414214), 0.9 * (some(0.732051) - 0.5));
      const radius = 0.008 + 0.05 * some(0.236068);
      things.forEach((thing, place) => {
        if (thing.near?.(center, radius)) return;
        kept[place] = (kept[place] ?? 0) + 1;
        for (let point = 0; point < 40; point += 1) {
          const at = new Vector3().setFromSphericalCoords(radius * ((point % 4) + 1) * 0.25, Math.PI * ((point * 0.381966) % 1), 2 * Math.PI * ((point * 0.618034) % 1));
          expect(thing(at.add(center))).toBe(0);
        }
      });
    }
    // Assez souvent loin de tout pour que cela serve, et de cette pièce seule presque toujours.
    expect(kept[0]).toBeGreaterThan(500);
    expect(kept[1]).toBeGreaterThan(2500);
    mesh.scale.setScalar(0);
    expect(pieces.solid(mesh, mesh.position, 0).near?.(mesh.position, 1)).toBe(false);
  });

  it('emporte une pièce prise d’un seul élan, même serrée entre ses voisines', () => {
    const pieces = createPieces(positionOf(new Chess()));
    pieces.begin({ kind: 'remove', square: 'b8' });
    const [knight] = pieces.inAir;
    if (!knight) throw new Error('rien en l’air');
    const strides: number[] = [];
    for (let done = false; !done;) {
      const before = knight.position.clone();
      done = pieces.step();
      strides.push(before.distanceTo(knight.position));
    }
    const mean = strides.reduce((sum, stride) => sum + stride, 0) / strides.length;
    expect(Math.max(...strides) / mean).toBeLessThan(1.6);
  });

  it('sent un cavalier là où il est, tourné comme il est', () => {
    const pieces = fenPieces('4k3/8/8/8/3N4/8/8/4K3 w - - 0 1');
    const knight = meshesOf(pieces).find(({ name }) => name === 'white-knight');
    if (!knight) throw new Error('pièce absente');
    knight.updateMatrixWorld(true);
    const solid = pieces.solids();
    // Le bout du nez et la nuque sont dans la tête ; à côté d'elle, l'air.
    const vertices = knight.geometry.getAttribute('position');
    let felt = 0;
    for (let index = 0; index < vertices.count; index += 1) {
      const vertex = new Vector3().fromBufferAttribute(vertices, index);
      if (vertex.y < 0.02 || vertex.y > 0.05) continue;
      const inside = vertex.clone().multiply(new Vector3(0.9, 1, 0.9)).applyMatrix4(knight.matrixWorld);
      felt += 1;
      expect(solid(inside)).toBeGreaterThan(0);
    }
    expect(felt).toBeGreaterThan(100);
    const beside = new Vector3(0, 0.035, 0.014).applyMatrix4(knight.matrixWorld);
    const ahead = new Vector3(0.014, 0.035, 0).applyMatrix4(knight.matrixWorld);
    expect([solid(beside), solid(ahead)].filter((depth) => depth > 0)).toHaveLength(1);
  });
});

describe('asidePlace', () => {
  // Quinze pièces d'un camp peuvent être prises ; vingt-trois sortent si ses huit pions se
  // promeuvent d'abord. Chacune prend au plus la place d'un roi.
  const radius = Math.max(...startingPieces.map(radiusOf));
  const places = (['w', 'b'] as Color[]).flatMap((color) =>
    Array.from({ length: 23 }, (_, place) => asidePlace(color, place)),
  );

  it('fait tenir toutes les pièces sorties sur la table, sans toucher l’échiquier', () => {
    for (const { x, y, z } of places) {
      expect(y).toBe(0);
      expect(Math.abs(x) - radius).toBeGreaterThan(BOARD_SIDE / 2);
      expect(Math.abs(x) + radius).toBeLessThan(TABLE.width / 2);
      expect(Math.abs(z) + radius).toBeLessThan(TABLE.depth / 2);
    }
  });

  it('ne fait se toucher aucune de ces pièces', () => {
    for (const [index, place] of places.entries()) {
      for (const other of places.slice(index + 1)) {
        expect(place.distanceTo(other)).toBeGreaterThan(2 * radius);
      }
    }
  });

  it('commence au bord de l’échiquier, au milieu, et s’en éloigne file après file', () => {
    const distance = (place: number) => asidePlace('b', place).length();

    for (let place = 1; place < 23; place += 1) expect(distance(place)).toBeGreaterThan(distance(0));
    for (let place = 6; place < 23; place += 1) {
      expect(asidePlace('b', place).x).toBeGreaterThan(asidePlace('b', 0).x);
    }
  });
});
