import { Chess, type Color, type Square } from 'chess.js';
import { Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { describe, expect, it } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { emptyAside } from '../game/aside';
import { type Gesture, gesturesOf } from '../game/gestures';
import { positionOf } from '../game/position';
import { STEP_SECONDS } from '../game/steps';
import { squareCenter } from './board';
import { Body } from './body';
import { PieceMesh, type PieceSet, createPieces } from './pieces';
import { MIDDLE, REST, RETREAT, gripOf } from './seat';
import { SeatedPlay } from './seated-play';

const model = await loadPlayerModel();
const START = new Chess().fen();

/** Une position, et ceux qui y sont assis. */
function sit(fen = START, colors: Color[] = ['w', 'b']) {
  const chess = new Chess(fen);
  const pieces = createPieces(positionOf(chess));
  const play = new SeatedPlay(pieces);
  const bodies = Object.fromEntries(colors.map((color) => [color, new Body(clone(model), {})]));
  for (const color of colors) play.seat(color, bodies[color] ?? new Body(clone(model), {}));
  return { chess, pieces, play, bodies };
}

/** Joue ces gestes jusqu'au bout, comme la lecture, et montre chaque pas ; rend leur durée. */
function perform(play: SeatedPlay, gestures: Gesture[], seen: () => void = () => undefined): number {
  let steps = 0;
  gestures.forEach((gesture, index) => {
    play.begin(gesture, gestures[index + 1]);
    for (let done = false; !done; steps += 1) {
      if (steps > 5000) throw new Error('le geste ne finit pas');
      done = play.step();
      play.live(STEP_SECONDS);
      seen();
    }
  });
  return steps * STEP_SECONDS;
}

function on(pieces: PieceSet, square: Square): PieceMesh {
  const mesh = pieces.children.find(({ position }) => position.distanceTo(squareCenter(square)) < 1e-9);
  if (!(mesh instanceof PieceMesh)) throw new Error(`rien en ${square}`);
  return mesh;
}

function wait(play: SeatedPlay, seconds: number): void {
  for (let step = 0; step < seconds / STEP_SECONDS; step += 1) play.live(STEP_SECONDS);
}

/** Où est la main de ce joueur, dans le repère de la scène. */
function gripOfHand(play: SeatedPlay, color: Color, side: 'right' | 'left'): Vector3 {
  const { x, y, z } = play.postureOf(color)?.[side].grip ?? new Vector3(NaN);
  return color === 'w' ? new Vector3(x, y, z) : new Vector3(-x, y, -z);
}

describe('SeatedPlay', () => {
  it('va chercher la pièce, la porte et la lâche : rien ne bouge avant que la main y soit', () => {
    for (const [fen, move, color] of [
      [START, 'e4', 'w'],
      [START.replace(' w ', ' b '), 'e5', 'b'],
    ] as const) {
      const { chess, pieces, play } = sit(fen);
      const { from, to } = chess.move(move);
      const mesh = on(pieces, from);
      let moved = 0;
      let away = 0;
      perform(play, [{ kind: 'move', from, to }], () => {
        const still = mesh.position.distanceTo(squareCenter(from)) < 1e-9;
        if (play.leading?.holding === mesh) {
          expect(play.leading.color).toBe(color);
          away = Math.max(away, gripOfHand(play, color, 'right').distanceTo(gripOf(mesh, mesh.position)));
          if (!still) moved += 1;
        } else {
          expect(still || play.leading === undefined).toBe(true);
        }
      });

      expect(moved).toBeGreaterThan(50);
      expect(away).toBeLessThan(1e-9);
      expect(on(pieces, to)).toBe(mesh);
    }
  });

  it('finit le geste quand la pièce est posée : la main rentre pendant que l’autre commence', () => {
    const { play } = sit();
    perform(play, [{ kind: 'move', from: 'e2', to: 'e4' }]);
    expect(play.leading).toBeUndefined();
    expect(play.busy).toBe(true);
    const left = gripOfHand(play, 'w', 'right');
    play.begin({ kind: 'move', from: 'e7', to: 'e5' });
    for (let step = 0; step < 60; step += 1) {
      play.step();
      play.live(STEP_SECONDS);
    }
    expect(play.leading?.color).toBe('b');
    expect(gripOfHand(play, 'w', 'right').distanceTo(left)).toBeGreaterThan(0.02);

    wait(play, 2);
    expect(play.postureOf('w')?.right).toBe(REST.right);
    expect(play.busy).toBe(true);
    play.show(positionOf(new Chess()), emptyAside());
    expect(play.busy).toBe(false);
  });

  it('mène une prise d’une seule main : la pièce qui prend, puis l’autre jusqu’à la table', () => {
    const { chess, pieces, play } = sit('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1');
    const [taker, taken] = [on(pieces, 'e4'), on(pieces, 'd5')];
    const held: PieceMesh[] = [];
    let alone = 0;
    const gestures = gesturesOf(chess.move('exd5'));
    const before = new Map<PieceMesh, Vector3>();
    perform(play, gestures, () => {
      const { holding } = play.leading ?? {};
      if (holding && held.at(-1) !== holding) held.push(holding);
      // La pièce prise ne s'écarte que sous la main.
      const far = gripOfHand(play, 'w', 'right').distanceTo(gripOf(taken, taken.position));
      if (taken.position.distanceTo(before.get(taken) ?? taken.position) > 1e-9) alone = Math.max(alone, far);
      before.set(taken, taken.position.clone());
    });

    expect(held).toEqual([taker, taken]);
    expect(alone).toBeLessThan(0.1);
    expect(on(pieces, 'd5')).toBe(taker);
    expect(pieces.aside.children).toEqual([taken]);
  });

  it('roque d’une seule main, le roi puis la tour', () => {
    const { chess, pieces, play } = sit('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
    const [king, rook] = [on(pieces, 'e1'), on(pieces, 'h1')];
    const held = new Set<PieceMesh | undefined>();
    const sides = new Set<string>();
    perform(play, gesturesOf(chess.move('O-O')), () => {
      if (!play.leading) return;
      held.add(play.leading.holding);
      sides.add(play.leading.side);
    });

    expect([...held].filter(Boolean)).toEqual([king, rook]);
    expect(sides).toEqual(new Set(['right']));
    expect([on(pieces, 'g1'), on(pieces, 'f1')]).toEqual([king, rook]);
  });

  it('se promeut de la main gauche, et prend de la droite si le pion prend', () => {
    const count = (fen: string, san: string) => {
      const { chess, pieces, play } = sit(fen);
      const sides: string[] = [];
      perform(play, gesturesOf(chess.move(san)), () => {
        const { side } = play.leading ?? {};
        if (side && sides.at(-1) !== side) sides.push(side);
      });
      wait(play, 2);
      expect(play.postureOf(san === 'a1=N' ? 'b' : 'w')).toMatchObject(REST);
      return { sides, standing: pieces.children.map(({ name }) => name).sort() };
    };

    expect(count('8/P7/8/8/8/8/8/k1K5 w - - 0 1', 'a8=Q')).toEqual({
      sides: ['left'],
      standing: ['black-king', 'white-king', 'white-queen'],
    });
    expect(count('8/8/8/8/8/8/p7/2k1K3 b - - 0 1', 'a1=N').sides).toEqual(['left']);
    expect(count('1r6/P7/8/8/8/8/8/k1K5 w - - 0 1', 'axb8=Q').sides).toEqual(['right', 'left']);
  });

  it('écarte l’autre main quand le corps se penche loin, et la ramène', () => {
    const { play } = sit('4k3/8/8/8/8/8/8/R3K3 w - - 0 1');
    const furthest = (from: Square, to: Square) => {
      let away = 0;
      perform(play, [{ kind: 'move', from, to }], () => {
        away = Math.max(away, REST.left.grip.distanceTo(play.postureOf('w')?.left.grip ?? REST.left.grip));
      });
      return away;
    };

    expect(furthest('a1', 'a8')).toBeGreaterThan(0.15);
    wait(play, 2);
    expect(play.postureOf('w')?.left).toBe(REST.left);
    // Tout près, de l'autre côté, rien ne la gêne.
    expect(furthest('e1', 'f2')).toBe(0);
  });

  it('retire la main devant laquelle l’autre joueur vient jouer, et elle seule, puis la rend', () => {
    const { play } = sit('3rk3/8/8/8/8/8/8/6K1 b - - 0 1');
    perform(play, [{ kind: 'move', from: 'd8', to: 'd1' }]);
    const posture = () => play.postureOf('w');
    // Le geste est fini : les mains commencent à peine à rentrer.
    expect(posture()?.right.grip.distanceTo(RETREAT.right.grip)).toBeLessThan(1e-3);
    expect(posture()?.left.grip.distanceTo(RETREAT.left.grip)).toBeLessThan(1e-3);
    wait(play, 2);
    expect(posture()).toMatchObject(REST);
    perform(play, [{ kind: 'move', from: 'd1', to: 'd4' }]);
    wait(play, 2);
    perform(play, [{ kind: 'move', from: 'd4', to: 'd5' }], () => {
      expect(posture()?.right).toBe(REST.right);
    });
  });

  it('laisse les pièces d’une place vide se déplacer seules, et tout le monde les suivre des yeux', () => {
    const { play, pieces } = sit(START, ['w']);
    expect(play.alive).toBe(true);
    expect(play.postureOf('b')).toBeUndefined();
    const mesh = on(pieces, 'a7');
    perform(play, [{ kind: 'move', from: 'a7', to: 'a5' }], () => {
      expect(play.leading).toBeUndefined();
    });
    expect(on(pieces, 'a5')).toBe(mesh);
    expect(play.postureOf('w')?.gaze.x).toBeLessThan(-0.1);
    wait(play, 2);
    expect(play.postureOf('w')?.gaze.distanceTo(MIDDLE)).toBeLessThan(1e-3);
  });

  it('sans personne, mène les pièces comme elles se mènent seules', () => {
    const { play, pieces, chess } = sit(START, []);
    const alone = createPieces(positionOf(chess));
    expect(play.alive).toBe(false);
    play.begin({ kind: 'move', from: 'g1', to: 'f3' });
    alone.begin({ kind: 'move', from: 'g1', to: 'f3' });
    for (let done = false; !done; ) {
      done = alone.step();
      expect(play.step()).toBe(done);
      expect(pieces.children.map(({ position }) => position)).toEqual(alone.children.map(({ position }) => position));
    }
  });

  it('suit des yeux la main qui joue, chacun de sa place', () => {
    const { play } = sit();
    play.begin({ kind: 'move', from: 'a2', to: 'a4' });
    for (let step = 0; step < 300; step += 1) {
      play.step();
      play.live(STEP_SECONDS);
    }
    const hand = gripOfHand(play, 'w', 'right');
    const [white, black] = [play.postureOf('w')?.gaze, play.postureOf('b')?.gaze];
    expect(white?.distanceTo(hand)).toBeLessThan(0.1);
    expect(white?.distanceTo(MIDDLE)).toBeGreaterThan(0.1);
    expect(black?.x).toBeCloseTo(-(white?.x ?? 0), 9);
    expect(black?.z).toBeCloseTo(-(white?.z ?? 0), 9);
  });

  it('respire au temps vrai, chacun à son moment, et les mains rentrent à la vitesse du jeu', () => {
    const { play, bodies } = sit();
    const heights = () => {
      play.pose();
      return ['w', 'b'].map((color) => {
        const head = bodies[color]?.getObjectByName('DEF-head');
        return head?.getWorldPosition(new Vector3()).y ?? NaN;
      });
    };
    const [white = 0, black = 0] = heights();
    play.speed = 40;
    play.live(1.9);
    const [later = 0, other = 0] = heights();
    expect(later).toBeGreaterThan(white + 0.003);
    expect(other).toBeLessThan(black);
    play.live(1.9);
    expect(heights()[0]).toBeCloseTo(white, 6);

    play.speed = 1;
    perform(play, [{ kind: 'move', from: 'e2', to: 'e4' }]);
    play.speed = 40;
    play.live(0.05);
    expect(play.postureOf('w')?.right).toBe(REST.right);
  });

  it('se remet au repos quand on montre une autre position, même au milieu d’un geste', () => {
    const { play, pieces, chess } = sit();
    play.begin({ kind: 'move', from: 'e2', to: 'e4' });
    for (let step = 0; step < 200; step += 1) play.step();
    expect(play.postureOf('w')?.right).not.toBe(REST.right);

    play.show(positionOf(chess), emptyAside());
    expect(play.leading).toBeUndefined();
    expect(play.postureOf('w')).toMatchObject(REST);
    play.live(1);
    expect(play.postureOf('w')?.right).toBe(REST.right);
    expect(play.step()).toBe(false);
    expect(on(pieces, 'e2').name).toBe('white-pawn');
  });

  it('refuse un geste impossible, comme les pièces', () => {
    const { play } = sit();
    expect(() => {
      play.begin({ kind: 'move', from: 'e4', to: 'e5' });
    }).toThrow('geste impossible');
  });
});
