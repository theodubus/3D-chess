import { Chess, type Color, DEFAULT_POSITION } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { FakeEngine } from '../../vendor/shallowred/src/engine/FakeEngine';
import { UciSession } from '../../vendor/shallowred/src/engine/UciSession';
import type { ClockBudget } from '../../vendor/shallowred/src/GameClock';
import { PieceMesh, type PieceSet, createPieces } from '../scene/pieces';
import { squareCenter } from '../scene/board';
import { type Aside, emptyAside } from './aside';
import { type Gesture, applyGesture } from './gestures';
import { LiveGame, type LiveSettings, type Thinker } from './live';
import { asideAfter, positionAfter } from './pgn';
import type { Stage } from './playback';
import { type Position, positionOf } from './position';
import { STEP_SECONDS } from './steps';

const STEPS_PER_GESTURE = 24;
const GESTURE_MS = STEPS_PER_GESTURE * STEP_SECONDS * 1000;

/** Une scène qui joue chaque geste en un dixième de seconde, et tient ses pièces à jour. */
class FakeStage implements Stage {
  position = new Map<string, unknown>();
  aside = emptyAside();
  followings: (Gesture | undefined)[] = [];
  private gesture: Gesture | undefined;
  private left = 0;

  show(position: Position, aside: Aside): void {
    this.position = new Map(position);
    this.aside = aside;
  }

  begin(gesture: Gesture, following?: Gesture): void {
    if (this.gesture) throw new Error('un geste est déjà en cours');
    this.gesture = gesture;
    this.followings.push(following);
    this.left = STEPS_PER_GESTURE;
  }

  step(): boolean {
    if (!this.gesture) throw new Error('aucun geste en cours');
    this.left -= 1;
    if (this.left > 0) return false;
    applyGesture(this.position as Parameters<typeof applyGesture>[0], this.gesture, this.aside);
    this.gesture = undefined;
    return true;
  }
}

/** Un joueur dont le test donne les coups un à un, après le temps de réflexion qu'il veut. */
class Puppet implements Thinker {
  asked: { position: string; turn: Color; budget: () => ClockBudget }[] = [];
  answer: (move: string) => void = () => undefined;
  break: (error: unknown) => void = () => undefined;

  search(position: string, budget: () => ClockBudget, turn: Color): Promise<string> {
    this.asked.push({ position, turn, budget });
    return new Promise((resolve, reject) => {
      this.answer = resolve;
      this.break = reject;
    });
  }
}

const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function setup(settings: Partial<LiveSettings> = {}, fen = DEFAULT_POSITION) {
  let now = 5_000;
  const stage = new FakeStage();
  const puppet = new Puppet();
  const chess = new Chess(fen);
  const live = new LiveGame(
    stage,
    puppet,
    { control: { initialMs: 60_000, incrementMs: 0 }, clockDuringGestures: false, ...settings },
    chess,
    () => now,
  );
  /** Le temps passe pour tout le monde ; la page, elle, donne une image toutes les 20 ms. */
  const pass = (ms: number) => {
    for (let left = ms; left > 0; left -= 20) {
      now += Math.min(left, 20);
      live.advance(Math.min(left, 20) / 1000);
    }
  };
  /** Répond ce coup après ce temps de réflexion, sans attendre qu'il se joue. */
  const answer = async (move: string, after = 0) => {
    pass(after);
    puppet.answer(move);
    await settled();
  };
  /** Laisse le coup en cours se jouer jusqu'au bout. */
  const land = () => {
    while (live.moving) pass(20);
  };
  const play = async (...moves: string[]) => {
    for (const move of moves) {
      await answer(move);
      land();
    }
  };
  /** Passe du temps vrai sans que la page dessine, comme derrière un autre onglet. */
  const hide = (ms: number) => {
    now += ms;
  };
  return { stage, puppet, chess, live, pass, answer, land, play, hide };
}

/** Les coups d'une partie écrite en SAN, comme un moteur les rend. */
function uci(sans: string): string[] {
  const chess = new Chess();
  return sans.split(' ').map((san) => chess.move(san).lan);
}

describe('LiveGame', () => {
  it('montre le départ, demande un coup aux blancs, puis chaque coup avec ceux d’avant', async () => {
    const { stage, puppet, live, play } = setup();
    expect(stage.position).toEqual(positionOf(new Chess()));
    expect(live.ply).toBeUndefined();
    expect(puppet.asked.map(({ position, turn }) => [position, turn])).toEqual([['position startpos', 'w']]);

    await play('e2e4', 'c7c5');
    expect(puppet.asked.map(({ position, turn }) => [position, turn])).toEqual([
      ['position startpos', 'w'],
      ['position startpos moves e2e4', 'b'],
      ['position startpos moves e2e4 c7c5', 'w'],
    ]);
    expect(live.ply).toMatchObject({ number: 1, color: 'b', san: 'c5' });
    expect(live.game.plies.map(({ number, color, san }) => [number, color, san])).toEqual([
      [1, 'w', 'e4'],
      [1, 'b', 'c5'],
    ]);
  });

  it('part d’une autre position si on la lui donne', async () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 b - - 3 40';
    const { puppet, live, play } = setup({}, fen);
    await play('e8e7');

    expect(puppet.asked.map(({ position, turn }) => [position, turn])).toEqual([
      [`position fen ${fen}`, 'b'],
      [`position fen ${fen} moves e8e7`, 'w'],
    ]);
    expect(live.ply).toMatchObject({ number: 40, color: 'b' });
  });

  it('ne demande le coup suivant qu’une fois tous les gestes finis', async () => {
    const { stage, puppet, live, pass, answer, play } = setup();
    await play(...uci('e4 d5'));
    await answer('e4d5');
    expect(live.ply?.san).toBe('exd5');
    expect([live.moving, puppet.asked.length]).toEqual([true, 3]);

    pass(2 * GESTURE_MS - 20);
    expect([live.moving, puppet.asked.length]).toEqual([true, 3]);
    pass(40);
    expect([live.moving, puppet.asked.length]).toEqual([false, 4]);
    // Une prise se mène d'un seul mouvement : la scène sait dès le premier geste ce qui le suit.
    expect(stage.followings.at(-2)).toEqual({ kind: 'move', from: 'e4', to: 'd5' });
    expect(stage.followings.at(-1)).toBeUndefined();
  });

  it('joue les gestes plus vite si on le demande, sans presser la pendule', async () => {
    const { live, pass, answer } = setup({ clockDuringGestures: true });
    live.speed = 2;
    await answer('e2e4');
    pass(GESTURE_MS / 2 - 10);
    expect(live.moving).toBe(true);
    pass(20);
    expect(live.moving).toBe(false);
    expect(live.remaining.w).toBeCloseTo(60_000 - GESTURE_MS / 2 - 10, 0);
  });

  it.each([
    ['une vraie scène', createPieces(new Map())],
    ['une fausse', new FakeStage()],
  ])('mène une partie entière d’un moteur factice, la scène égale à chess.js à chaque demi-coup : %s', async (_, stage) => {
    const chess = new Chess();
    let ready = () => {};
    const session = new UciSession(new FakeEngine(), ({ state }) => {
      if (state === 'ready') ready();
    });
    const connected = new Promise<void>((resolve) => (ready = resolve));
    session.start();
    await connected;
    let now = 0;
    const control = { initialMs: 3_600_000, incrementMs: 0 };
    const live = new LiveGame(stage, session, { control, clockDuringGestures: false }, chess, () => now);

    let checked = 0;
    while (!live.end) {
      await settled();
      while (live.moving) {
        now += 100;
        live.advance(0.1);
      }
      if (live.game.plies.length === checked) continue;
      checked += 1;
      expect(shown(stage), live.ply?.san).toEqual(positionOf(chess));
      expect(positionAfter(live.game, checked)).toEqual(positionOf(chess));
    }
    await session.dispose();

    expect(chess.isGameOver()).toBe(true);
    expect(checked).toBe(chess.history().length);
    expect(checked).toBeGreaterThan(20);
    if (stage instanceof FakeStage) expect(stage.aside).toEqual(asideAfter(live.game, checked));
  });
});

/** Les pièces que montre une scène, chacune sur sa case. */
function shown(stage: PieceSet | FakeStage): unknown {
  if (stage instanceof FakeStage) return stage.position;
  const squares = new Map(new Chess().board().flatMap((row, rank) =>
    row.map((_, file) => {
      const square = `${'abcdefgh'.charAt(file)}${String(8 - rank)}`;
      const { x, z } = squareCenter(square as Parameters<typeof squareCenter>[0]);
      return [`${x.toFixed(3)} ${z.toFixed(3)}`, square] as const;
    }),
  ));
  return new Map(
    stage.children
      .filter((mesh) => mesh instanceof PieceMesh)
      .map(({ piece, position: { x, z } }) => [squares.get(`${x.toFixed(3)} ${z.toFixed(3)}`), piece]),
  );
}

describe('la pendule', () => {
  it('compte la réflexion au temps vrai, même quand la page ne dessine pas', async () => {
    const { live, puppet, pass, hide, answer } = setup();
    expect([live.running, live.remaining]).toEqual(['w', { w: 60_000, b: 60_000 }]);
    pass(1_000);
    expect(live.remaining).toEqual({ w: 59_000, b: 60_000 });

    hide(2_500);
    expect(puppet.asked[0]?.budget()).toEqual({ wtime: 56_500, btime: 60_000, winc: 0, binc: 0 });
    await answer('e2e4');
    hide(9_000);
    expect(live.remaining).toEqual({ w: 56_500, b: 60_000 });
  });

  it('s’arrête pendant un geste, puis repart pour l’autre, l’incrément ajouté', async () => {
    const { live, pass, answer, land } = setup({ control: { initialMs: 60_000, incrementMs: 2_000 } });
    await answer('e2e4', 5_000);
    expect(live.running).toBeNull();
    pass(GESTURE_MS / 2);
    expect(live.remaining).toEqual({ w: 55_000, b: 60_000 });

    land();
    expect(live.running).toBe('b');
    expect(live.remaining).toEqual({ w: 57_000, b: 60_000 });
    await answer('e7e5', 3_000);
    expect(live.remaining).toEqual({ w: 57_000, b: 57_000 });
    land();
    expect(live.running).toBe('w');
    expect(live.remaining).toEqual({ w: 57_000, b: 59_000 });
  });

  it('lit d’elle-même l’heure du navigateur', async () => {
    const control = { initialMs: 60_000, incrementMs: 0 };
    const live = new LiveGame(new FakeStage(), new Puppet(), { control, clockDuringGestures: false });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(live.remaining.w).toBeLessThan(59_990);
    expect(live.remaining.w).toBeGreaterThan(50_000);
  });

  it('tourne pendant le geste de qui joue, si on l’a choisi', async () => {
    const { live, pass, hide, answer, land } = setup({
      control: { initialMs: 60_000, incrementMs: 2_000 },
      clockDuringGestures: true,
    });
    await answer('e2e4', 5_000);
    pass(60);
    expect(live.running).toBe('w');
    expect(live.remaining.w).toBeCloseTo(54_940, 6);
    // Page cachée, le geste n'avance pas : la pendule l'attend.
    hide(30_000);
    expect(live.remaining.w).toBeCloseTo(54_940, 6);

    land();
    expect(live.running).toBe('b');
    expect(live.remaining.w).toBeCloseTo(57_000 - GESTURE_MS, 6);
  });

  it('fait perdre qui réfléchit trop, et n’attend plus son coup', async () => {
    const { live, chess, pass, answer, play } = setup();
    await play('e2e4');
    pass(59_990);
    expect(live.end).toBeUndefined();
    pass(20);

    expect(live.end).toEqual({ reason: 'time', winner: 'w' });
    expect([live.running, live.remaining.b]).toEqual([null, 0]);
    await answer('e7e5');
    expect([live.moving, chess.history()]).toEqual([false, ['e4']]);
  });

  it('voit la chute au moment où le coup arrive, même entre deux images', async () => {
    const { live, chess, hide, answer } = setup();
    hide(60_001);
    await answer('e2e4');

    expect(live.end).toEqual({ reason: 'time', winner: 'b' });
    expect(chess.history()).toEqual([]);
  });

  it('peut tomber pendant un geste : la pièce va quand même jusqu’à sa case', async () => {
    const { live, stage, chess, puppet, pass, answer, land } = setup({ clockDuringGestures: true });
    await answer('e2e4', 59_960);
    pass(60);
    expect(live.end).toEqual({ reason: 'time', winner: 'b' });
    expect(live.moving).toBe(true);

    land();
    expect(stage.position).toEqual(positionOf(chess));
    expect(puppet.asked).toHaveLength(1);
    expect(live.end).toEqual({ reason: 'time', winner: 'b' });
  });

  it('peut tomber à l’image même où la pièce se pose', async () => {
    const { live, puppet, pass, answer } = setup({ clockDuringGestures: true });
    await answer('e2e4', 60_000 - GESTURE_MS + 1);
    pass(GESTURE_MS - 20);
    expect([live.end, live.moving]).toEqual([undefined, true]);
    pass(20);

    expect([live.end, live.moving]).toEqual([{ reason: 'time', winner: 'b' }, false]);
    expect([live.running, live.remaining]).toEqual([null, { w: 0, b: 60_000 }]);
    expect(puppet.asked).toHaveLength(1);
  });

  it('ne fait pas perdre contre un roi seul', () => {
    const { live, pass } = setup({}, '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1');
    pass(60_020);

    expect(live.end).toEqual({ reason: 'time' });
  });
});

describe('la fin', () => {
  const FIFTY = '4k3/8/8/8/8/8/4P3/R3K3 w - - 99 80';
  it.each([
    ['le mat', { reason: 'checkmate', winner: 'b' }, uci('f3 e5 g4 Qh4#'), undefined],
    ['le mat des blancs', { reason: 'checkmate', winner: 'w' }, uci('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#'), undefined],
    [
      'le pat',
      { reason: 'stalemate' },
      uci('e3 a5 Qh5 Ra6 Qxa5 h5 h4 Rah6 Qxc7 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6 Qe6'),
      undefined,
    ],
    ['le matériel', { reason: 'material' }, ['e1e2'], '4k3/8/8/8/8/8/4p3/4K3 w - - 0 1'],
    ['la répétition', { reason: 'repetition' }, uci('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'), undefined],
    ['les cinquante coups', { reason: 'fifty' }, ['a1a2'], FIFTY],
  ] as const)('reconnaît %s, que chess.js confirme, une fois le geste fini', async (_, end, moves, fen) => {
    const { live, chess, puppet, stage, answer, play } = setup({ clockDuringGestures: true }, fen);
    await play(...moves.slice(0, -1));
    expect([live.end, chess.isGameOver()]).toEqual([undefined, false]);
    await answer(moves.at(-1) ?? '');

    // Le coup est trouvé : le temps ne peut plus le faire perdre, même à la pendule qui tourne.
    expect([chess.isGameOver(), live.end, live.running]).toEqual([true, undefined, null]);
    while (live.moving) live.advance(0.02);
    expect(live.end).toEqual(end);
    expect(live.running).toBeNull();
    expect(stage.position).toEqual(positionOf(chess));
    expect(puppet.asked).toHaveLength(moves.length);
  });

  it('dit une panne du moteur, et ne laisse rien tourner', async () => {
    for (const [error, message] of [
      [new Error('Délai de réponse UCI dépassé.'), 'Délai de réponse UCI dépassé.'],
      ['parti', 'parti'],
    ] as const) {
      const { live, puppet, pass } = setup();
      puppet.break(error);
      await settled();
      pass(1_000);

      expect(live.end).toEqual({ reason: 'error', message });
      expect([live.running, live.moving, live.remaining.w]).toEqual([null, false, 60_000]);
    }
  });

  it.each(['e2e5', '0000', '(none)', ''])('dit un coup illégal, « %s », et ne laisse rien tourner', async (move) => {
    const { live, chess, stage, puppet, pass, answer } = setup();
    await answer(move);
    pass(1_000);

    expect(live.end).toEqual({ reason: 'error', message: `Le moteur a joué un coup illégal : ${move}.` });
    expect([live.running, live.moving, live.remaining.w]).toEqual([null, false, 60_000]);
    expect(stage.position).toEqual(positionOf(chess));
    expect(puppet.asked).toHaveLength(1);
  });

  it('s’arrête à la demande : la pièce en l’air se pose, et la première raison reste', async () => {
    const { live, chess, stage, puppet, pass, answer, land } = setup();
    await answer('e2e4');
    pass(40);
    live.stop();
    expect(live.end).toEqual({ reason: 'stopped' });
    expect(live.running).toBeNull();
    land();
    expect(stage.position).toEqual(positionOf(chess));
    expect(puppet.asked).toHaveLength(1);

  });

  it('garde la première raison de finir : le moteur qu’on arrête peut encore se plaindre', async () => {
    const { live, puppet } = setup();
    live.stop();
    puppet.break(new Error('Connexion fermée.'));
    await settled();

    expect(live.end).toEqual({ reason: 'stopped' });
  });
});

describe('la pause', () => {
  it('arrête la pièce en l’air et la pendule qui tourne, et les reprend où elles étaient', async () => {
    const { live, pass, answer } = setup({ clockDuringGestures: true });
    await answer('e2e4');
    pass(40);
    const before = live.remaining;
    live.pause();
    expect([live.paused, live.moving, live.running]).toEqual([true, false, null]);
    pass(5_000);
    expect(live.remaining).toEqual(before);

    live.resume();
    expect([live.paused, live.moving, live.running]).toEqual([false, true, 'w']);
    pass(20);
    expect(live.remaining.w).toBeCloseTo(before.w - 20, 6);
  });

  it('laisse arrêtée une pendule qui l’était', async () => {
    const { live, answer, land } = setup();
    live.pause();
    live.resume();
    await answer('e2e4');
    // Une reprise de trop ne réveille pas celle que la première pause avait arrêtée.
    live.resume();
    expect(live.running).toBeNull();
    live.pause();
    live.resume();
    expect(live.running).toBeNull();

    land();
    expect([live.running, live.remaining]).toEqual(['b', { w: 60_000, b: 60_000 }]);
  });

  it('garde le coup trouvé entre-temps, et le joue à la reprise', async () => {
    const { live, chess, pass, answer, land, play } = setup();
    pass(1_000);
    live.pause();
    // Une seconde pause n'y change rien : c'est la première qui sait qui réfléchissait.
    live.pause();
    await answer('e2e4', 3_000);
    expect([live.moving, chess.history()]).toEqual([false, []]);

    live.resume();
    expect([live.moving, chess.history()]).toEqual([true, ['e4']]);
    expect(live.remaining.w).toBe(59_000);
    land();
    // Rejouer le même coup trouvé serait illégal.
    live.pause();
    live.resume();
    expect([live.end, live.running]).toEqual([undefined, 'b']);
    await play('e7e5');
    expect(chess.history()).toEqual(['e4', 'e5']);
  });

  it('se lève quand la partie s’arrête, et ne reprend plus après', async () => {
    const { live, answer, land } = setup();
    await answer('e2e4');
    live.pause();
    live.stop();
    expect([live.paused, live.moving]).toEqual([false, true]);
    land();

    live.pause();
    expect(live.paused).toBe(false);
    live.resume();
    expect(live.running).toBeNull();
  });
});
