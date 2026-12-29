import { Chess, type Color, type Piece, SQUARES, type Square } from 'chess.js';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../game/examples';
import type { Gesture } from '../game/gestures';
import { asideAfter, positionAfter, readPgn } from '../game/pgn';
import { type Position, positionOf } from '../game/position';
import specialMoves from '../game/special-moves.pgn?raw';
import { STEP_SECONDS, StepClock } from '../game/steps';
import { BOARD, BOARD_SIDE, squareCenter } from './board';
import { PieceMesh, PieceSet, asidePlace, createPieces } from './pieces';
import { createScene } from './scene';
import { TABLE } from './table';

const startingPieces = createPieces(positionOf(new Chess())).children.filter(
  (child) => child instanceof PieceMesh,
);

function find(name: string): PieceMesh {
  const piece = startingPieces.find((mesh) => mesh.name === name);
  if (!piece) throw new Error(`pièce absente : ${name}`);
  return piece;
}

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
    const names = startingPieces.map((piece) => piece.name);
    const count = (name: string) => names.filter((other) => other === name).length;

    for (const color of ['white', 'black']) {
      expect(count(`${color}-pawn`)).toBe(8);
      for (const type of ['rook', 'knight', 'bishop']) expect(count(`${color}-${type}`)).toBe(2);
      for (const type of ['queen', 'king']) expect(count(`${color}-${type}`)).toBe(1);
    }
  });

  it('donne la même forme aux deux couleurs, et une matière plus claire aux blancs', () => {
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
    const { r, b } = find('white-queen').material.color;

    expect(r).toBeGreaterThan(b + 0.2);
  });

  it('tourne chaque camp vers l’autre, de trois quarts', () => {
    const facing = (name: string) => new Vector3(1, 0, 0).applyEuler(find(name).rotation);

    expect(facing('white-knight').z).toBeLessThan(-0.3);
    expect(facing('black-knight').z).toBeGreaterThan(0.3);
    expect(Math.abs(facing('white-knight').x)).toBeGreaterThan(0.7);
    expect(facing('white-knight').add(facing('black-knight')).length()).toBeCloseTo(0, 9);
  });

  it('porte et reçoit des ombres', () => {
    for (const piece of startingPieces) {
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
