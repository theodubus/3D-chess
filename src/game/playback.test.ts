import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { Gesture } from './gestures';
import type { Aside } from './aside';
import { type Game, asideAfter, positionAfter, readPgn } from './pgn';
import { Playback, type Stage } from './playback';
import type { Position } from './position';
import specialMoves from './special-moves.pgn?raw';
import { STEP_SECONDS } from './steps';

const STEPS_PER_GESTURE = 10;

/** Une scène qui note ce qu'on lui demande, chaque geste durant dix pas. */
class FakeStage implements Stage {
  shown: Position[] = [];
  played: Gesture[] = [];
  steps = 0;
  private left = 0;

  show(position: Position): void {
    this.shown.push(position);
    this.left = 0;
  }

  begin(gesture: Gesture): void {
    if (this.left > 0) throw new Error('un geste est déjà en cours');
    this.played.push(gesture);
    this.left = STEPS_PER_GESTURE;
  }

  step(): boolean {
    if (this.left === 0) throw new Error('aucun geste en cours');
    this.steps += 1;
    this.left -= 1;
    return this.left === 0;
  }
}

const game = readPgn(specialMoves);
const opening = readPgn('1. e4 d5 2. exd5 *');

function setup(played: Game = game) {
  const stage = new FakeStage();
  const playback = new Playback(stage, played);
  /** Fait passer ce nombre de pas, un à un ; le demi-pas tient les arrondis à l'écart. */
  const pass = (steps: number) => {
    playback.advance((0.5 * STEP_SECONDS) / playback.speed);
    for (let step = 0; step < steps; step += 1) playback.advance(STEP_SECONDS / playback.speed);
    playback.advance((-0.5 * STEP_SECONDS) / playback.speed);
  };
  const finish = () => {
    for (let step = 0; step < 100_000 && playback.moving; step += 1) pass(1);
    if (playback.moving) throw new Error('la lecture ne finit pas');
  };
  return { stage, playback, pass, finish };
}

describe('Playback', () => {
  it('montre le départ, et n’en bouge pas sans qu’on le demande', () => {
    const { stage, playback, pass } = setup();
    pass(1000);

    expect(stage.shown).toEqual([game.start]);
    expect(stage.played).toEqual([]);
    expect(playback.moving).toBe(false);
    expect(playback.ply).toBeUndefined();
    expect([playback.atStart, playback.atEnd]).toEqual([true, false]);
  });

  it('joue tous les gestes de la partie, dans l’ordre, puis s’arrête', () => {
    const { stage, playback, finish } = setup();
    playback.play();
    expect([playback.playing, playback.moving]).toEqual([true, true]);
    finish();

    expect(stage.played).toEqual(game.plies.flatMap(({ gestures }) => gestures));
    expect(playback.playing).toBe(false);
    expect([playback.atStart, playback.atEnd]).toEqual([false, true]);
    expect(playback.ply?.san).toBe('Qxg2#');
  });

  it('laisse voir chaque coup 0,4 seconde, mais enchaîne les gestes d’une prise', () => {
    const { stage, playback, pass } = setup(opening);
    playback.play();
    pass(1 + STEPS_PER_GESTURE);
    expect(stage.played).toHaveLength(1);
    pass(96);
    expect(stage.played).toHaveLength(1);
    pass(1);
    expect(stage.played).toHaveLength(2);
    expect(playback.ply?.san).toBe('d5');

    pass(STEPS_PER_GESTURE + 97);
    expect(stage.played.at(-1)).toEqual({ kind: 'remove', square: 'd5' });
    pass(STEPS_PER_GESTURE);
    expect(stage.played.at(-1)).toEqual({ kind: 'move', from: 'e4', to: 'd5' });
  });

  it('annonce à la scène le geste qui suit dans le même coup, et aucun après le dernier', () => {
    const { stage, playback, finish } = setup();
    const begin = stage.begin.bind(stage);
    const announced: (Gesture | undefined)[] = [];
    stage.begin = (gesture: Gesture, following?: Gesture) => {
      begin(gesture);
      announced.push(following);
    };
    playback.play();
    finish();

    expect(announced).toEqual(game.plies.flatMap(({ gestures }) => [...gestures.slice(1), undefined]));
  });

  it('s’arrête au milieu d’un geste, et reprend où il en était', () => {
    const { stage, playback, pass, finish } = setup();
    playback.play();
    pass(5);
    playback.pause();
    pass(50);
    expect(stage.steps).toBe(4);
    expect(playback.moving).toBe(false);

    playback.play();
    pass(3);
    expect(stage.steps).toBe(7);
    expect(stage.shown).toHaveLength(1);
    finish();
    expect(stage.played).toEqual(game.plies.flatMap(({ gestures }) => gestures));
  });

  it('avance d’un demi-coup et s’arrête', () => {
    const { stage, playback, finish } = setup(opening);
    for (const [index, { san }] of opening.plies.entries()) {
      playback.next();
      expect([playback.playing, playback.moving]).toEqual([false, true]);
      finish();
      expect(playback.ply?.san).toBe(san);
      expect(playback.atEnd).toBe(index === 2);
    }
    playback.next();

    expect(playback.moving).toBe(false);
    expect(stage.played).toEqual(opening.plies.flatMap(({ gestures }) => gestures));
    expect(stage.shown.at(-1)).toEqual(positionAfter(opening, 3));
  });

  it('commence aussitôt le coup demandé, même pendant le temps de repos', () => {
    const { stage, playback, pass } = setup(opening);
    playback.play();
    pass(1 + STEPS_PER_GESTURE);
    playback.next();
    pass(1);

    expect(stage.played).toHaveLength(2);
  });

  it('finit d’un coup le demi-coup en cours quand on demande le suivant', () => {
    const { stage, playback, pass, finish } = setup(opening);
    playback.next();
    pass(5);
    playback.next();
    expect(stage.shown.at(-1)).toEqual(positionAfter(opening, 1));
    finish();

    expect(playback.ply?.san).toBe('d5');
    expect(stage.played).toHaveLength(2);
  });

  it('finit d’un coup le dernier demi-coup, sans rien jouer après', () => {
    const { stage, playback, pass } = setup(opening);
    playback.goTo(2);
    playback.next();
    pass(5);
    playback.next();

    expect(playback.moving).toBe(false);
    expect(stage.shown.at(-1)).toEqual(positionAfter(opening, 3));
  });

  it('finit un geste arrêté en l’air avant tout autre', () => {
    const { stage, playback, pass, finish } = setup(opening);
    playback.goTo(2);
    playback.play();
    pass(5);
    playback.pause();
    playback.next();
    expect(stage.shown.at(-1)).toEqual(positionAfter(opening, 2));
    finish();

    expect(playback.ply?.san).toBe('exd5');
    expect(stage.played).toEqual(opening.plies[2]?.gestures);
  });

  it('revient d’un demi-coup, celui en cours compris, sans passer le départ', () => {
    const { stage, playback, pass } = setup();
    playback.goTo(10);
    playback.previous();
    expect(playback.ply).toBe(game.plies[8]);
    expect(stage.shown.at(-1)).toEqual(positionAfter(game, 9));

    playback.play();
    pass(5);
    playback.previous();
    expect(playback.moving).toBe(false);
    expect(stage.shown.at(-1)).toEqual(positionAfter(game, 9));

    playback.goTo(0);
    playback.previous();
    expect(playback.atStart).toBe(true);
    expect(stage.shown.at(-1)).toEqual(game.start);
  });

  it('montre, à chaque saut, les pièces sorties de l’échiquier avec la position', () => {
    const shown: Aside[] = [];
    const stage = new FakeStage();
    const show = stage.show.bind(stage);
    const playback = new Playback(
      Object.assign(stage, {
        show: (position: Position, aside: Aside) => {
          show(position);
          shown.push(aside);
        },
      }),
      opening,
    );
    playback.goTo(3);
    playback.previous();
    playback.load(game);

    const pawn = { color: 'b', type: 'p' };
    expect(asideAfter(opening, 3)).toEqual({ w: [], b: [pawn] });
    expect(shown).toEqual([
      { w: [], b: [] },
      { w: [], b: [pawn] },
      { w: [], b: [] },
      { w: [], b: [] },
    ]);
  });

  it('joue le coup suivant sans attendre après un retour en arrière', () => {
    const { stage, playback, pass } = setup(opening);
    playback.play();
    pass(1 + STEPS_PER_GESTURE);
    playback.previous();
    playback.play();
    pass(1);

    expect(stage.played).toEqual([
      { kind: 'move', from: 'e2', to: 'e4' },
      { kind: 'move', from: 'e2', to: 'e4' },
    ]);
  });

  it('reprend au début quand on relance une partie finie', () => {
    const { stage, playback, pass, finish } = setup(opening);
    playback.goTo(3);
    playback.play();
    pass(1);
    expect(playback.ply?.san).toBe('e4');
    finish();
    expect(stage.played).toHaveLength(4);
  });

  it('finit le dernier demi-coup, arrêté en l’air, au lieu de recommencer', () => {
    const { playback, pass, finish } = setup(opening);
    playback.goTo(2);
    playback.next();
    pass(5);
    playback.pause();
    playback.play();
    expect(playback.playing).toBe(true);
    expect(playback.ply?.san).toBe('exd5');
    finish();

    expect(playback.ply?.san).toBe('exd5');
  });

  it('annonce le demi-coup suivant dès que le précédent est posé, et l’instant où il commencera', () => {
    const { stage, playback, pass } = setup(opening);
    const said: { gesture: Gesture; following: Gesture | undefined; at: number }[] = [];
    let now = 0;
    Object.assign(stage, {
      expect: (gesture: Gesture, following: Gesture | undefined, steps: number) => said.push({ gesture, following, at: now + steps }),
    });
    const begun: number[] = [];
    playback.play();
    for (; playback.moving && now < 5000; now += 1) {
      const before = stage.played.length;
      pass(1);
      if (stage.played.length > before) begun.push(now);
    }
    // Les trois demi-coups, le dernier en deux gestes : le premier part sans annonce, et rien ne suit le dernier.
    const [, second, third] = opening.plies;
    expect(said.map(({ gesture, following }) => [gesture, following])).toEqual([
      [second?.gestures[0], undefined],
      [third?.gestures[0], third?.gestures[1]],
    ]);
    expect(said.map(({ at }) => at)).toEqual(begun.slice(1, 3));

    // Un coup à la fois : on ne sait pas si le suivant viendra.
    said.length = 0;
    playback.goTo(0);
    playback.next();
    pass(100);
    expect(playback.moving).toBe(false);
    expect(said).toEqual([]);
  });

  it('va plus vite sans rien jouer d’autre', () => {
    const { stage, playback } = setup();
    playback.speed = 4;
    playback.play();
    playback.advance(2.5 * STEP_SECONDS);

    // Dix pas : le premier commence le geste.
    expect(stage.steps).toBe(9);
  });

  it('oublie la partie d’avant quand on en charge une autre', () => {
    const { stage, playback, pass, finish } = setup();
    playback.play();
    pass(300);
    playback.load(opening);
    expect(stage.shown.at(-1)).toEqual(opening.start);
    expect([playback.atStart, playback.moving]).toEqual([true, false]);

    stage.played = [];
    playback.play();
    finish();
    expect(stage.played).toEqual(opening.plies.flatMap(({ gestures }) => gestures));
  });

  it('n’a rien à jouer dans une partie sans coup', () => {
    const { playback } = setup(readPgn(`[FEN "${new Chess().fen()}"]\n\n*`));
    playback.play();
    expect(playback.moving).toBe(false);
    playback.next();
    expect(playback.moving).toBe(false);
  });

  it('dit à qui de jouer, et si la partie continue : oui pour le coup suivant, non pour un saut', () => {
    const shown: [turn: string, follows: boolean | undefined][] = [];
    const stage = new FakeStage();
    const show = stage.show.bind(stage);
    stage.show = (position: Position, _?: Aside, turn?: string, follows?: boolean) => {
      show(position);
      shown.push([turn ?? '', follows]);
    };
    const playback = new Playback(stage, opening);
    playback.goTo(1);
    playback.next();
    playback.advance(5 * STEP_SECONDS);
    playback.next();
    playback.goTo(3);
    playback.previous();
    playback.load(readPgn('*'));

    expect(shown).toEqual([
      ['w', false],
      ['b', false],
      ['b', true],
      ['w', true],
      ['b', false],
      ['w', false],
      ['w', false],
    ]);
  });

  it('prend la suite d’une partie qu’on vient de voir : à sa fin, sans saut, et prête à revenir', () => {
    const { stage, playback } = setup();
    const follows: (boolean | undefined)[] = [];
    const show = stage.show.bind(stage);
    stage.show = (position: Position, _?: Aside, __?: string, follow?: boolean) => {
      show(position);
      follows.push(follow);
    };
    playback.adopt(opening);

    expect(follows).toEqual([true]);
    expect(stage.shown.at(-1)).toEqual(positionAfter(opening, 3));
    expect([playback.atEnd, playback.moving]).toEqual([true, false]);
    playback.previous();
    expect(playback.ply?.san).toBe('d5');
  });
});
