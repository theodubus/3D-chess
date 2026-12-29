import { type Color, Chess, DEFAULT_POSITION } from 'chess.js';
import {
  type ClockBudget,
  GameClock,
  type TimeControl,
} from '../../vendor/shallowred/src/GameClock';
import { emptyAside } from './aside';
import { type Gesture, gesturesOf } from './gestures';
import type { Game, Ply } from './pgn';
import type { Stage } from './playback';
import { positionOf } from './position';
import { StepClock } from './steps';

/** Qui choisit les coups : le moteur, ou un faux dans les tests. */
export interface Thinker {
  /**
   * Cherche un coup, écrit comme en UCI (`e2e4`, `e7e8q`), dans la position que dit cette
   * commande UCI. `budget` se lit au moment de chercher : le temps court déjà.
   */
  search(position: string, budget: () => ClockBudget, turn: Color): Promise<string>;
}

/** Ce qui se choisit avant la partie. */
export interface LiveSettings {
  control: TimeControl;
  /** Vrai si la pendule de qui joue tourne pendant qu'il déplace ses pièces. */
  clockDuringGestures: boolean;
}

export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'material'
  | 'repetition'
  | 'fifty'
  | 'time'
  | 'stopped'
  | 'error';

/** Comment la partie a fini ; sans gagnant, elle est nulle, ou arrêtée. */
export interface LiveEnd {
  reason: EndReason;
  winner?: Color;
  /** Ce qui n'a pas marché, en français, quand `reason` vaut `error`. */
  message?: string;
}

/**
 * Mène une partie en direct sur une scène : demande un coup, le joue par ses gestes, puis passe
 * à l'autre. Elle ne connaît ni la scène, ni le moteur, ni l'écran.
 */
export class LiveGame {
  /** Combien de fois plus vite que la main ; la pendule, elle, va toujours au temps vrai. */
  speed = 1;
  end: LiveEnd | undefined;
  paused = false;
  readonly game: Game;

  private readonly start: string;
  private readonly clock: GameClock;
  private readonly steps = new StepClock();
  /** Les gestes qui restent au coup en cours, celui qui se joue compris. */
  private gestures: Gesture[] = [];
  /** Le coup trouvé pendant la pause, à jouer à la reprise. */
  private found: string | undefined;
  /** Qui la pause a interrompu. */
  private halted: Color | null = null;
  /** Le temps de la partie, en millisecondes, réflexion en cours non comprise. */
  private elapsed = 0;
  private thinkingSince: number | undefined;

  constructor(
    private readonly stage: Stage,
    private readonly thinker: Thinker,
    private readonly settings: LiveSettings,
    private readonly chess = new Chess(),
    private readonly realTime = () => performance.now(),
  ) {
    this.start = chess.fen();
    this.game = { start: positionOf(chess), plies: [] };
    this.clock = new GameClock(settings.control, () => this.time);
    stage.show(this.game.start, emptyAside());
    this.clock.start(chess.turn());
    this.think();
  }

  /** Le temps qui reste à chacun, en millisecondes. */
  get remaining(): Record<Color, number> {
    return this.clock.remaining;
  }

  /** Celui dont la pendule tourne. */
  get running(): Color | null {
    return this.clock.runningColor;
  }

  /** Vrai tant qu'une pièce bouge, même la partie finie : elle va jusqu'à sa case. */
  get moving(): boolean {
    return this.gestures.length > 0 && !this.paused;
  }

  /** Le dernier demi-coup joué, ou qui se joue. */
  get ply(): Ply | undefined {
    return this.game.plies.at(-1);
  }

  /** Arrête tout où il est, pièce en l'air et pendule comprises ; le moteur finit de réfléchir. */
  pause(): void {
    if (this.paused || this.end) return;
    this.paused = true;
    this.halted = this.running;
    this.clock.pause();
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    if (this.halted) this.clock.resume(this.halted);
    const { found } = this;
    this.found = undefined;
    if (found !== undefined) this.receive(found);
  }

  /** Met fin à la partie avant qu'elle finisse. */
  stop(): void {
    this.finish({ reason: 'stopped' });
  }

  /** Fait passer ce temps réel, en secondes : les gestes avancent, et la pendule se relève. */
  advance(seconds: number): void {
    if (this.paused) return;
    if (this.gestures.length > 0) {
      this.elapsed += seconds * 1000;
      const steps = this.steps.take(seconds * this.speed);
      for (let step = 0; step < steps && this.gestures.length > 0; step += 1) this.step();
    }
    this.checkFlag();
  }

  /**
   * L'heure de la pendule. Une réflexion se mesure au temps vrai, comme le moteur mesure la
   * sienne ; un geste, au temps qu'on lui fait passer : page cachée, il attend, et la pendule avec.
   */
  private get time(): number {
    const thinking = this.thinkingSince === undefined ? 0 : this.realTime() - this.thinkingSince;
    return this.elapsed + thinking;
  }

  private think(): void {
    this.thinkingSince = this.realTime();
    const from = this.start === DEFAULT_POSITION ? 'startpos' : `fen ${this.start}`;
    const played = this.chess.history({ verbose: true }).map(({ lan }) => ` ${lan}`);
    const moves = played.length > 0 ? ` moves${played.join('')}` : '';
    this.thinker
      .search(`position ${from}${moves}`, () => this.clock.budget(), this.chess.turn())
      .then(
        (move) => {
          if (this.paused) this.found = move;
          else this.receive(move);
        },
        (error: unknown) => {
          this.fail(error instanceof Error ? error.message : String(error));
        },
      );
  }

  private receive(found: string): void {
    this.checkFlag();
    if (this.end) return;
    this.stopThinking();
    const before = this.chess.moveNumber();
    let move;
    try {
      move = this.chess.move(found);
    } catch {
      this.fail(`Le moteur a joué un coup illégal : ${found}.`);
      return;
    }
    // Le coup qui finit la partie arrête la pendule : on ne perd pas au temps en posant un mat.
    if (!this.settings.clockDuringGestures || this.chess.isGameOver()) this.clock.pause();
    const { color, san } = move;
    this.gestures = gesturesOf(move);
    this.game.plies.push({ number: before, color, san, gestures: [...this.gestures] });
    this.beginGesture();
  }

  private stopThinking(): void {
    this.elapsed = this.time;
    this.thinkingSince = undefined;
  }

  private step(): void {
    if (!this.stage.step()) return;
    this.gestures.shift();
    if (this.beginGesture()) return;
    // Le temps de cette image est encore à qui vient de jouer, même s'il le fait tomber.
    this.checkFlag();
    if (this.end) return;
    const end = this.endOnBoard();
    this.clock.completeMove(this.chess.turn() === 'w' ? 'b' : 'w', false);
    if (end) this.finish(end);
    else this.think();
  }

  /** Commence le premier geste qui reste ; faux s'il n'en reste pas. */
  private beginGesture(): boolean {
    const [gesture, following] = this.gestures;
    if (gesture) this.stage.begin(gesture, following);
    return gesture !== undefined;
  }

  /** La fin que dit l'échiquier, une fois le coup joué. */
  private endOnBoard(): LiveEnd | undefined {
    const { chess } = this;
    if (chess.isCheckmate()) return { reason: 'checkmate', winner: chess.turn() === 'w' ? 'b' : 'w' };
    if (chess.isStalemate()) return { reason: 'stalemate' };
    if (chess.isInsufficientMaterial()) return { reason: 'material' };
    if (chess.isThreefoldRepetition()) return { reason: 'repetition' };
    if (chess.isDrawByFiftyMoves()) return { reason: 'fifty' };
    return undefined;
  }

  private checkFlag(): void {
    this.clock.update();
    const { flagged } = this.clock;
    if (!flagged || this.end) return;
    const winner = flagged === 'w' ? 'b' : 'w';
    // Seul, un roi ne mate pas : son adversaire à court de temps n'a pas perdu.
    const alone = this.chess.board().flat().filter((cell) => cell?.color === winner).length === 1;
    this.finish(alone ? { reason: 'time' } : { reason: 'time', winner });
  }

  private fail(message: string): void {
    this.finish({ reason: 'error', message });
  }

  /** Finit la partie une seule fois : la première raison l'emporte. */
  private finish(end: LiveEnd): void {
    if (this.end) return;
    this.end = end;
    this.paused = false;
    this.clock.pause();
  }
}
