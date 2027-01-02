import { Chess, type Color, type Square } from 'chess.js';
import { Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { describe, expect, it, vi } from 'vitest';
import { loadPlayerModel } from '../../test/player-model';
import { emptyAside } from '../game/aside';
import { type Gesture, gesturesOf } from '../game/gestures';
import { readPgn } from '../game/pgn';
import { Playback } from '../game/playback';
import { positionOf } from '../game/position';
import { STEP_SECONDS, StepClock } from '../game/steps';
import { squareCenter } from './board';
import { Body } from './body';
import { PieceMesh, type PieceSet, createPieces } from './pieces';
import { MIDDLE } from './habits';
import { CHIN_REST, REST, RETREAT, SIDE_REST, gripOf } from './seat';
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

/** Vrai une fois, puis faux : un seul pas. */
function once(): () => boolean {
  let left = 1;
  return () => (left -= 1) >= 0;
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

  it('garde le dos penché pendant que la main passe par-dessus la pièce posée pour reprendre l’autre', () => {
    // 4. fxg7 des coups spéciaux, où Théo a vu le dos se balancer (T-0035), puis la main reculer (T-0039).
    const { chess, play, bodies } = sit('r1bqkbnr/ppp1p1pp/2n2P2/3p4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 1 4');
    const seen: { held: string | undefined; lean: number; hand: number }[] = [];
    perform(play, gesturesOf(chess.move('fxg7')), () => {
      const posture = play.postureOf('w');
      if (!posture) return;
      seen.push({ held: play.leading?.holding?.name, lean: bodies.w?.leanOf(posture) ?? NaN, hand: -posture.right.grip.z });
    });

    const [put, taken] = [seen.findLastIndex(({ held }) => held === 'white-pawn'), seen.findIndex(({ held }) => held === 'black-pawn')];
    const [from, to] = [seen[put]?.lean ?? NaN, seen[taken]?.lean ?? NaN];
    const between = seen.slice(put, taken);
    expect(between.length).toBeGreaterThan(50);
    expect(Math.min(...between.map(({ hand }) => hand))).toBeGreaterThan((seen[put]?.hand ?? NaN) - 0.01);
    // D'un dixième de degré près, il va tout droit de l'une à l'autre.
    expect(from).toBeGreaterThan(20);
    expect(Math.min(...between.map(({ lean }) => lean))).toBeGreaterThan(Math.min(from, to) - 0.1);
    expect(Math.max(...between.map(({ lean }) => lean))).toBeLessThan(Math.max(from, to) + 0.5);
  });

  it('penche le dos avec la main, de son départ à son arrivée, au lieu de le jeter en avant au milieu', () => {
    // 17. Rd8# de l'Opéra. Avant T-0042, le dos attendait que la tour soit à mi-chemin, et la tête partait à 117 cm/s.
    const { play, bodies } = sit('4k3/8/8/8/8/8/8/3RK3 w - - 0 1');
    const seen: { holding: boolean; lean: number; head: number }[] = [];
    const look = () => {
      play.pose();
      const posture = play.postureOf('w');
      const head = bodies.w?.getObjectByName('DEF-head')?.getWorldPosition(new Vector3()).z ?? NaN;
      if (posture) seen.push({ holding: play.leading?.holding !== undefined, lean: bodies.w?.leanOf(posture) ?? NaN, head });
    };
    perform(play, [{ kind: 'move', from: 'd1', to: 'd8' }], look);
    const landed = seen.length;
    for (let step = 0; step < 1 / STEP_SECONDS; step += 1) {
      play.live(STEP_SECONDS);
      look();
    }

    const carried = seen.slice(0, landed).filter(({ holding }) => holding).map(({ lean }) => lean);
    const [first = NaN, middle = NaN, last = NaN] = [carried[0], carried[Math.round(carried.length / 2)], carried.at(-1)];
    expect(last - first).toBeGreaterThan(25);
    expect(middle).toBeCloseTo((first + last) / 2, -1);
    carried.forEach((lean, step) => { expect(lean - (carried[step - 1] ?? lean)).toBeGreaterThan(-0.01); });
    // À chaque instant, sur un vingtième de seconde, à l'aller comme au retour.
    const span = Math.round(0.05 / STEP_SECONDS);
    const speeds = seen.slice(span).map(({ head }, step) => Math.abs(head - (seen[step]?.head ?? NaN)) / 0.05);
    expect(Math.max(...speeds)).toBeLessThan(0.75);
  });

  it('ne se redresse pas pour prendre une pièce, s’il se penche déjà et doit la poser plus loin', () => {
    // 8… Bh3 des coups spéciaux : le menton sur la main, il se redressait de huit degrés pour prendre le fou, puis se penchait de vingt.
    const { play, bodies } = sit('4k3/8/8/8/8/8/8/3RK3 w - - 0 1');
    for (let waited = 0; play.postureOf('w')?.left !== CHIN_REST; waited += 1) {
      if (waited > 60) throw new Error('la main ne va jamais au menton');
      wait(play, 1);
    }
    const leans: number[] = [];
    perform(play, [{ kind: 'move', from: 'd1', to: 'd7' }], () => {
      const posture = play.postureOf('w');
      if (posture) leans.push(bodies.w?.leanOf(posture) ?? NaN);
    });
    expect(leans[0]).toBeGreaterThan(17.5);
    expect(leans.at(-1)).toBeGreaterThan(20);
    expect(Math.min(...leans)).toBeGreaterThan(17.5);
  });

  it('roque d’une seule main, le roi puis la tour', () => {
    const { chess, pieces, play } = sit('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
    const [king, rook] = [on(pieces, 'e1'), on(pieces, 'h1')];
    const held = new Set<PieceMesh | undefined>();
    const sides = new Set<string>();
    let freed = 0;
    perform(play, gesturesOf(chess.move('O-O')), () => {
      // Entre le roi et la tour, la main ne rentre pas : elle ne s'arrête de mener qu'une fois le coup fini.
      if (!play.leading) freed += 1;
      if (!play.leading) return;
      held.add(play.leading.holding);
      sides.add(play.leading.side);
    });

    expect(freed).toBeLessThanOrEqual(1);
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
    wait(play, 1);
    expect(posture()).toMatchObject(REST);
    perform(play, [{ kind: 'move', from: 'd1', to: 'd4' }]);
    wait(play, 1);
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
    // La moitié d'une respiration, avant qu'un regard ne quitte le milieu de l'échiquier.
    play.live(0.7);
    const [later = 0, other = 0] = heights();
    expect(later).toBeGreaterThan(white + 0.001);
    expect(other).toBeLessThan(black);

    play.speed = 1;
    perform(play, [{ kind: 'move', from: 'e2', to: 'e4' }]);
    play.speed = 40;
    play.live(0.05);
    expect(play.postureOf('w')?.right).toBe(REST.right);
  });

  it('pose le menton sur sa main pour réfléchir, puis la rend à la table avant de jouer', () => {
    const { play, bodies } = sit();
    const left = () => play.postureOf('w')?.left;
    // C'est aux blancs : ils réfléchissent, et y vont d'eux-mêmes en quelques secondes.
    for (let waited = 0; left() !== CHIN_REST; waited += 1) {
      if (waited > 60) throw new Error('la main ne va jamais au menton');
      wait(play, 1);
    }
    expect(play.postureOf('w')?.lean).toBeGreaterThan(play.postureOf('b')?.lean ?? Infinity);
    play.pose();
    const hand = bodies.w?.getObjectByName('DEF-handL')?.getWorldPosition(new Vector3());
    const head = bodies.w?.getObjectByName('DEF-head')?.getWorldPosition(new Vector3());
    expect(hand?.distanceTo(head ?? new Vector3())).toBeLessThan(0.18);

    play.begin({ kind: 'move', from: 'e2', to: 'e4' });
    const started = gripOfHand(play, 'w', 'right');
    let lowered = false;
    for (let step = 0; step < 2000 && !play.leading?.holding; step += 1) {
      play.step();
      play.live(STEP_SECONDS);
      const moving = gripOfHand(play, 'w', 'right').distanceTo(started) > 1e-6;
      if (moving && !lowered) {
        lowered = true;
        expect(left()?.grip.y).toBeLessThan(0.85);
      }
    }
    expect(lowered).toBe(true);
    wait(play, 1);
    expect(left()?.chin).toBe(0);
  });

  it('porte la main au menton juste après son coup, et jamais pour en revenir en chemin', () => {
    const { play } = sit();
    const shuffle = Array.from({ length: 16 }, (_, move) => `${String(move + 1)}. ${move % 2 ? 'Ng1 Ng8' : 'Nf3 Nf6'}`).join(' ');
    const playback = new Playback(play, readPgn(`${shuffle} *`));
    playback.play();
    const last = { w: 0, b: 0 };
    const trips: { by: Color; after: string | undefined; most: number }[] = [];
    while (playback.moving || play.busy) {
      playback.advance(STEP_SECONDS);
      play.live(STEP_SECONDS);
      for (const by of ['w', 'b'] as const) {
        const chin = play.postureOf(by)?.left.chin ?? NaN;
        if (chin > 0 && last[by] === 0) trips.push({ by, after: playback.ply?.color, most: 0 });
        const trip = trips.findLast((one) => one.by === by);
        if (trip) trip.most = Math.max(trip.most, chin);
        last[by] = chin;
      }
    }
    expect(trips.length).toBeGreaterThan(0);
    for (const { by, after, most } of trips) {
      expect(after).toBe(by);
      expect(most).toBe(1);
    }
  }, 20_000);

  it('change de place la main gauche de qui attend, et fait errer son regard', () => {
    const { play } = sit();
    const places = new Set<unknown>();
    const gazes = new Set<string>();
    for (let second = 0; second < 90; second += 1) {
      wait(play, 1);
      const { left, gaze } = play.postureOf('b') ?? {};
      for (const known of [REST.left, SIDE_REST, CHIN_REST]) if (left === known) places.add(known);
      gazes.add(gaze?.toArray().map((value) => value.toFixed(2)).join() ?? '');
    }
    expect(places.size).toBe(3);
    expect(gazes.size).toBeGreaterThan(15);
    expect(play.postureOf('b')?.right).toBe(REST.right);
  });

  it('refait la même chose à chaque fois, et de nouveau quand on remontre la position', () => {
    const story = ({ play, chess }: ReturnType<typeof sit>) => {
      play.show(positionOf(chess), emptyAside());
      return Array.from({ length: 30 }, () => {
        wait(play, 1);
        const { left, gaze } = play.postureOf('w') ?? {};
        return [left?.grip.toArray(), gaze?.toArray()];
      });
    };
    const one = sit();
    const first = story(one);
    expect(story(sit())).toEqual(first);
    expect(story(one)).toEqual(first);
  });

  it('donne la même image au même instant, que les images se suivent vite ou lentement', () => {
    const story = (images: number) => {
      const { play, pieces } = sit();
      const [steps, playback] = [new StepClock(), new Playback(play, readPgn('1. e4 d5 2. exd5 Qxd5 3. Nc3 *'))];
      playback.play();
      return Array.from({ length: 24 }, () => {
        for (let image = 0; image < images / 2; image += 1) {
          steps.each(1.000001 / images, (seconds) => {
            playback.advance(seconds);
            play.live(seconds);
          });
        }
        const seen = (['w', 'b'] as const).map((color) => {
          const { right, left, gaze } = play.postureOf(color) ?? {};
          return [right?.grip, left?.grip, gaze].map((at) => at?.toArray());
        });
        return [seen, pieces.inAir.map(({ position }) => position.toArray())];
      });
    };

    const slow = story(24);
    expect(story(60)).toEqual(slow);
    expect(story(240)).toEqual(slow);
    // Trois fois la même partie : sur une machine occupée, les cinq secondes de vitest n'y suffisent pas.
  }, 30_000);

  it('joue la même chose, que les mains cherchent leur chemin d’une traite ou un essai à la fois', () => {
    const story = (unhurried: boolean) => {
      const { play, pieces } = sit();
      play.unhurried = unhurried;
      const playback = new Playback(play, readPgn('1. e4 d5 2. exd5 *'));
      playback.play();
      let waited = 0;
      const seen: unknown[] = [];
      for (let step = 0; playback.moving || play.busy; step += 1) {
        // Tant qu'elles cherchent, le jeu les attend, et la page dessine.
        for (; !play.think(() => true); waited += 1) if (waited % 50 === 0) play.pose();
        playback.advance(STEP_SECONDS);
        play.live(STEP_SECONDS);
        if (step % 20 > 0) continue;
        const hands = (['w', 'b'] as const).flatMap((color) => {
          const { right, left } = play.postureOf(color) ?? {};
          return [right?.grip.toArray(), left?.grip.toArray()];
        });
        seen.push([hands, pieces.inAir.map(({ position }) => position.toArray())]);
      }
      return { waited, seen };
    };

    const [prompt, slow] = [story(false), story(true)];
    expect(prompt.waited).toBe(0);
    expect(slow.waited).toBeGreaterThan(300);
    expect(slow.seen.length).toBeGreaterThan(50);
    expect(slow.seen).toEqual(prompt.seen);
  });

  /** Mène cette lecture tant que `goOn` le veut, quarante essais par pas ; rend combien de fois chaque coup a fait attendre son départ. */
  function lead({ play, pieces }: ReturnType<typeof sit>, playback: Playback, goOn: () => boolean): Record<string, number> {
    const waits: Record<string, number> = {};
    while (goOn()) {
      let left = 40;
      while (!play.think(() => (left -= 1) < 0)) {
        left = 40;
        // Une main qui rentre ne compte pas : seulement celle dont une pièce attend.
        const san = playback.ply?.san ?? '';
        if (!play.leading && pieces.inAir.length > 0) waits[san] = (waits[san] ?? 0) + 1;
      }
      playback.advance(STEP_SECONDS);
      play.live(STEP_SECONDS);
    }
    return waits;
  }

  it('cherche le coup suivant pendant que l’autre main rentre, et le joue alors sans attendre', () => {
    const table = sit();
    const { play, pieces } = table;
    play.unhurried = true;
    const game = readPgn('1. e4 d5 2. exd5 Qxd5 *');
    const playback = new Playback(play, game);
    playback.play();
    const waits = lead(table, playback, () => playback.moving || play.busy);

    expect(Object.keys(waits)).toEqual(['e4']);
    expect(waits.e4).toBeGreaterThan(1);
    expect(on(pieces, 'd5').piece).toEqual({ color: 'b', type: 'q' });
    expect(play.postureOf('b')?.right).toBe(REST.right);
  });

  it('cherche à nouveau si la partie s’arrête entre deux coups, et chacun vit pendant ce temps', () => {
    const table = sit();
    const { play, pieces } = table;
    play.unhurried = true;
    const playback = new Playback(play, readPgn('1. e4 e5 2. Nf3 *'));
    const pawn = on(pieces, 'e7');
    playback.play();
    // Le premier coup joué, la main qui l'a joué rentre, et le suivant se prépare.
    lead(table, playback, () => pieces.inAir[0] !== pawn);
    expect(pieces.inAir).toEqual([pawn]);
    playback.pause();
    const places = new Set<number>();
    for (let step = 0; step < 20 / STEP_SECONDS; step += 1) {
      lead(table, playback, once());
      places.add(play.postureOf('b')?.left.grip.x ?? NaN);
    }
    expect(places.size).toBeGreaterThan(50);
    expect(pawn.position).toEqual(squareCenter('e7'));

    playback.play();
    const waits = lead(table, playback, () => playback.moving || play.busy);
    expect(waits.e5).toBeGreaterThan(1);
    expect(waits.Nf3).toBeUndefined();
    expect(pawn.position.distanceTo(squareCenter('e5'))).toBeLessThan(1e-9);
  });

  it('oublie le coup préparé quand on montre une autre position', () => {
    const table = sit();
    const { play, pieces } = table;
    const playback = new Playback(play, readPgn('1. e4 e5 *'));
    playback.play();
    lead(table, playback, () => pieces.inAir[0]?.piece.color !== 'b');
    playback.previous();
    expect(pieces.inAir).toEqual([]);
    expect(on(pieces, 'e2').piece.type).toBe('p');
    playback.play();
    lead(table, playback, () => playback.moving || play.busy);
    expect(on(pieces, 'e5').piece).toEqual({ color: 'b', type: 'p' });
  });

  it('finit d’un coup de chercher quand un geste commence ou qu’une position se montre avant la fin', () => {
    const { play, chess } = sit();
    play.unhurried = true;
    play.begin({ kind: 'move', from: 'e2', to: 'e4' });
    expect(play.leading).toBeUndefined();
    expect(play.busy).toBe(true);
    // Une main qui cherche ne retient pas le souffle.
    play.breathe(1);
    expect(play.think(() => true)).toBe(false);
    play.step();
    expect(play.leading?.side).toBe('right');

    play.show(positionOf(chess), emptyAside());
    play.begin({ kind: 'move', from: 'e2', to: 'e4' });
    play.show(positionOf(chess), emptyAside());
    expect(play.leading).toBeUndefined();
    expect(play.think(() => true)).toBe(true);
    expect(play.busy).toBe(false);
  });

  it('laisse chacun où il est quand la partie continue, et fait rentrer la main qu’un coup fini d’un coup laisse en l’air', () => {
    const { play, pieces, chess } = sit();
    wait(play, 12);
    const before = [play.postureOf('w'), play.postureOf('b')];
    play.show(positionOf(chess), emptyAside(), 'w', true);
    expect([play.postureOf('w'), play.postureOf('b')]).toEqual(before);

    const { from, to } = chess.move('e4');
    play.begin({ kind: 'move', from, to });
    while (!play.leading?.holding) {
      play.step();
      play.live(STEP_SECONDS);
    }
    for (let step = 0; step < 40; step += 1) play.step();
    const hand = gripOfHand(play, 'w', 'right');
    play.show(positionOf(chess), emptyAside(), 'b', true);
    expect(play.leading).toBeUndefined();
    expect(gripOfHand(play, 'w', 'right')).toEqual(hand);
    expect(on(pieces, 'e4').name).toBe('white-pawn');
    wait(play, 1.5);
    expect(play.postureOf('w')?.right).toBe(REST.right);
  });

  it('sait à qui de jouer dans la position qu’on montre : c’est lui qui se met à réfléchir', () => {
    // Celui qui réfléchit bouge la main gauche en une ou deux secondes ; qui attend, pas avant cinq.
    const first = (turn: Color) => {
      const { play, chess } = sit();
      play.show(positionOf(chess), emptyAside(), turn);
      wait(play, 3);
      return (['w', 'b'] as const).filter((color) => play.postureOf(color)?.left !== REST.left);
    };
    expect(first('w')).toEqual(['w']);
    expect(first('b')).toEqual(['b']);
  });

  it('reprend son souffle au début quand on montre une position', () => {
    const { play, chess, bodies } = sit();
    const height = () => {
      play.pose();
      return bodies.w?.getObjectByName('DEF-head')?.getWorldPosition(new Vector3()).y;
    };
    play.show(positionOf(chess), emptyAside());
    const start = height();
    play.live(1.3);
    expect(height()).not.toBeCloseTo(start ?? NaN, 4);
    play.show(positionOf(chess), emptyAside());
    expect(height()).toBe(start);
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

  it('laisse un dos adossé partir avec sa main, puis revenir sans hâte ni rebond, et ne dit rien d’une place vide', () => {
    const chess = new Chess();
    const play = new SeatedPlay(createPieces(positionOf(chess)));
    play.seat('w', new Body(clone(model), {}, { lean: -22, tilt: 14, rise: 0.07 }));
    expect(play.leanOf('b')).toBeUndefined();
    wait(play, 1);
    const rest = play.leanOf('w') ?? NaN;
    expect(rest).toBeLessThan(-15);
    let most = -Infinity;
    perform(play, gesturesOf(chess.move('e4')), () => {
      most = Math.max(most, play.leanOf('w') ?? NaN);
    });
    expect(most).toBeGreaterThan(rest + 10);
    let before = play.leanOf('w') ?? NaN;
    const falls: number[] = [];
    for (let step = 0; step < 4 / STEP_SECONDS; step += 1) {
      play.live(STEP_SECONDS);
      const now = play.leanOf('w') ?? NaN;
      falls.push(before - now);
      before = now;
    }
    expect(Math.max(...falls) / STEP_SECONDS).toBeLessThan(80);
    expect(before).toBeLessThan(-15);
    play.show(positionOf(chess), { w: [], b: [] });
    expect(play.leanOf('w')).toBeCloseTo(rest, 0);
  });

  it('refuse un geste impossible, comme les pièces', () => {
    const { play } = sit();
    expect(() => {
      play.begin({ kind: 'move', from: 'e4', to: 'e5' });
    }).toThrow('geste impossible');
  });
});

describe('deux places', () => {
  const ROOK = '3rk3/8/8/8/8/8/8/6K1 b - - 0 1';
  const E4 = { kind: 'move', from: 'e2', to: 'e4' } as const;
  /** La main gauche des blancs s'est-elle retirée devant cette tour ? */
  const withdrawn = (play: SeatedPlay) => (play.postureOf('w')?.left.grip.distanceTo(RETREAT.left.grip) ?? NaN) < 1e-3;

  it.each([['les blancs', 'w', 'b'], ['les noirs', 'b', 'w']] as const)('se connaissent, %s assis d’abord', (_, one, other) => {
    const { play } = sit(ROOK, [one, other]);
    perform(play, [{ kind: 'move', from: 'd8', to: 'd1' }]);
    expect(withdrawn(play)).toBe(true);
    wait(play, 1);
    expect(play.postureOf('w')).toMatchObject(REST);
  });

  it('se connaissent aussi dans le coup qu’on prépare', () => {
    const { play } = sit(ROOK);
    const gesture = { kind: 'move', from: 'd8', to: 'd1' } as const;
    play.expect(gesture, undefined, 0);
    perform(play, [gesture]);
    expect(withdrawn(play)).toBe(true);
  });

  it('dont une vide : l’autre joue, prépare son coup et rentre la main sans elle', () => {
    const { play, pieces } = sit(START, ['w']);
    play.expect(E4, undefined, 0);
    perform(play, [E4]);
    wait(play, 2);
    expect(on(pieces, 'e4').piece).toEqual({ color: 'w', type: 'p' });
    expect(play.postureOf('w')?.right).toBe(REST.right);
    expect(sit(START, ['b']).play.alive).toBe(true);
  });

  it('dont une change d’occupant : le coup préparé se cherche à nouveau, et la main va chercher la pièce', () => {
    const { play } = sit();
    play.expect(E4, undefined, 0);
    play.seat('w', new Body(clone(model), {}));
    play.begin(E4);
    for (let step = 0; step < 10; step += 1) play.step();
    expect(play.leading).toMatchObject({ color: 'w', holding: undefined });
  });

  it('lisent le contour des pièces en s’asseyant, pas au premier coup', () => {
    const pieces = createPieces(positionOf(new Chess()));
    const solids = vi.spyOn(pieces, 'solids');
    new SeatedPlay(pieces).seat('w', new Body(clone(model), {}));
    expect(solids).toHaveBeenCalled();
  });

  it('respirent chacune à son moment, du repos à l’inspiration pleine', () => {
    const { play, bodies } = sit();
    const breaths = () =>
      (['w', 'b'] as const).map((color) => {
        const body = bodies[color];
        if (!body) throw new Error('place vide');
        const pose = vi.spyOn(body, 'pose');
        play.pose();
        const breath = pose.mock.lastCall?.[0].breath ?? NaN;
        pose.mockRestore();
        return breath;
      });
    const [white, black] = breaths();
    expect(white).toBeCloseTo(0, 9);
    expect(black).toBeCloseTo(0.952, 2);
    // Les noirs ont 43 % d'avance : ils finissent d'inspirer 7 % plus tard, et les blancs à la moitié.
    play.breathe(0.07 * 3.8);
    expect(breaths()[1]).toBeCloseTo(1, 9);
    play.breathe(0.43 * 3.8);
    expect(breaths()[0]).toBeCloseTo(1, 9);
  });

  it('réfléchissent tour à tour : les blancs d’abord, puis qui n’a pas joué', () => {
    // Qui réfléchit bouge la main gauche en une ou deux secondes ; qui attend, pas avant cinq.
    const musing = (play: SeatedPlay) => {
      wait(play, 2.3);
      return (['w', 'b'] as const).filter((color) => play.postureOf(color)?.left !== REST.left);
    };
    expect(musing(sit().play)).toEqual(['w']);
    const shown = sit();
    shown.play.show(positionOf(shown.chess), emptyAside());
    expect(musing(shown.play)).toEqual(['w']);
    for (const [fen, gesture, next] of [
      [START, E4, 'b'],
      [START.replace(' w ', ' b '), { kind: 'move', from: 'e7', to: 'e5' }, 'w'],
    ] as const) {
      const { play } = sit(fen);
      perform(play, [gesture]);
      expect(musing(play)).toEqual([next]);
    }
  });

  it('vides, laissent une prise se mener seule', () => {
    const { play, chess } = sit('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', []);
    const alone = createPieces(positionOf(chess));
    const gestures = gesturesOf(chess.move('exd5'));
    gestures.forEach((gesture, index) => {
      play.begin(gesture, gestures[index + 1]);
      alone.begin(gesture, gestures[index + 1]);
      for (let done = false; !done; ) {
        done = alone.step();
        expect(play.step()).toBe(done);
      }
    });
  });

  it('occupent la partie tant qu’une main porte une pièce, et la suivent des yeux avant même qu’elle la prenne', () => {
    const { play, pieces } = sit();
    const pawn = on(pieces, 'e2');
    play.begin(E4);
    let carried = 0;
    for (let done = false; !done; ) {
      done = play.step();
      play.live(STEP_SECONDS);
      const { leading } = play;
      if (leading) expect(play.busy).toBe(true);
      if (leading?.holding) carried += 1;
      // À mi-chemin, le regard est sur la main, pas encore sur le pion.
      const hand = gripOfHand(play, 'w', 'right');
      const apart = hand.distanceTo(gripOf(pawn, pawn.position));
      if (!leading || leading.holding || apart > 0.12 || apart < 0.08) continue;
      const { x, y, z } = play.postureOf('b')?.gaze ?? new Vector3(NaN);
      expect(new Vector3(-x, y, -z).distanceTo(hand)).toBeLessThan(0.07);
    }
    expect(carried).toBeGreaterThan(20);
  });
});
