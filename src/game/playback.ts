import type { Color } from 'chess.js';
import type { Aside } from './aside';
import type { Gesture } from './gestures';
import { type Game, type Ply, asideAfter, positionAfter } from './pgn';
import type { Position } from './position';
import { STEP_SECONDS, StepClock } from './steps';

/** Qui montre la partie, un geste à la fois : la scène, ou un faux dans les tests. */
export interface Stage {
  /**
   * Montre d'un coup cette position, et les pièces qui sont sorties de l'échiquier. `turn` dit à qui de
   * jouer ; `follows`, que la partie y continue, sans saut : ceux qui la jouent restent où ils sont.
   */
  show(position: Position, aside: Aside, turn: Color, follows?: boolean): void;
  /** Commence un geste ; `following`, du même coup, dit à la scène celui qui viendra ensuite. */
  begin(gesture: Gesture, following?: Gesture): void;
  /** Avance d'un pas ; vrai au pas qui finit le geste. */
  step(): boolean;
  /**
   * Annonce le demi-coup que `begin` commencera dans tant de pas, si on ne demande rien d'autre d'ici là : la
   * scène peut s'y préparer.
   */
  expect?(gesture: Gesture, following: Gesture | undefined, steps: number): void;
}

// Le temps qu'on laisse voir chaque coup avant le suivant.
const REST_STEPS = Math.round(0.4 / STEP_SECONDS);

/** Ce que fait la lecture : rien, tous les coups qui restent, ou un seul. */
type Mode = 'paused' | 'playing' | 'stepping';

/** Rejoue une partie sur une scène, qu'elle mène sans la connaître. */
export class Playback {
  /** Combien de fois plus vite que la main. */
  speed = 1;

  private readonly clock = new StepClock();
  private mode: Mode = 'paused';
  /** Les demi-coups commencés, le dernier peut-être en cours. */
  private begun = 0;
  /** Les gestes qui restent au demi-coup en cours, celui qui se joue compris. */
  private gestures: Gesture[] = [];
  private rest = 0;

  constructor(
    private readonly stage: Stage,
    private game: Game,
  ) {
    this.show();
  }

  /** Vrai tant qu'il reste des pas à faire : sinon, l'image ne change plus. */
  get moving(): boolean {
    return this.mode !== 'paused';
  }

  get playing(): boolean {
    return this.mode === 'playing';
  }

  /** Le dernier demi-coup joué, ou qui se joue ; aucun au départ. */
  get ply(): Ply | undefined {
    return this.game.plies[this.begun - 1];
  }

  get atStart(): boolean {
    return this.begun === 0;
  }

  /** Vrai quand le dernier demi-coup est commencé, même s'il se joue encore. */
  get atEnd(): boolean {
    return this.begun === this.game.plies.length;
  }

  /** Remplace la partie, à son départ et en pause. */
  load(game: Game): void {
    this.game = game;
    this.goTo(0);
  }

  /** Prend la suite d'une partie qu'on vient de voir jouer jusqu'au bout : rien ne saute, sinon à la demande. */
  adopt(game: Game): void {
    this.game = game;
    this.begun = game.plies.length;
    this.settle(true);
  }

  /** Joue jusqu'au bout ; depuis la fin, reprend au début. */
  play(): void {
    if (this.atEnd && this.gestures.length === 0) this.goTo(0);
    if (!this.atEnd || this.gestures.length > 0) this.mode = 'playing';
  }

  /** Arrête l'image où elle est, même au milieu d'un geste. */
  pause(): void {
    this.mode = 'paused';
  }

  /**
   * Joue un demi-coup, puis s'arrête. Un geste arrêté en l'air se finit ; un
   * demi-coup qui bouge encore finit d'un coup, et le suivant commence.
   */
  next(): void {
    const frozen = this.gestures.length > 0 && !this.moving;
    if (!frozen) this.settle(true);
    if (frozen || !this.atEnd) this.mode = 'stepping';
  }

  /** Revient d'un coup avant le dernier demi-coup commencé, et s'arrête. */
  previous(): void {
    this.goTo(Math.max(0, this.begun - 1));
  }

  /** Montre la partie après ce nombre de demi-coups, et s'arrête. */
  goTo(plies: number): void {
    this.begun = plies;
    this.settle();
  }

  /** Fait passer ce temps réel, en secondes. */
  advance(seconds: number): void {
    const steps = this.clock.take(seconds * this.speed);
    for (let step = 0; step < steps && this.moving; step += 1) this.step();
  }

  /** Montre la partie après les demi-coups commencés, celui en cours fini d'un coup, et s'arrête. */
  private settle(follows = false): void {
    this.gestures = [];
    this.rest = 0;
    this.mode = 'paused';
    this.show(follows);
  }

  private show(follows = false): void {
    const { game, begun } = this;
    const next = game.plies[begun]?.color ?? (this.ply?.color === 'w' ? 'b' : 'w');
    this.stage.show(positionAfter(game, begun), asideAfter(game, begun), next, follows);
  }

  private step(): void {
    if (this.gestures.length === 0) {
      if (this.rest > 0) this.rest -= 1;
      else this.beginPly();
      return;
    }
    if (!this.stage.step()) return;

    this.gestures.shift();
    if (this.beginGesture()) return;
    this.rest = REST_STEPS;
    if (this.mode === 'stepping' || this.atEnd) this.mode = 'paused';
    const [next, following] = this.coming();
    // Le repos fini, le demi-coup commence au pas d'après.
    if (this.playing && next) this.stage.expect?.(next, following, REST_STEPS + 1);
  }

  /** Les gestes du demi-coup qui vient ; aucun à la fin de la partie. */
  private coming(): Gesture[] {
    return this.game.plies.slice(this.begun, this.begun + 1).flatMap(({ gestures }) => gestures);
  }

  private beginPly(): void {
    this.gestures = this.coming();
    this.begun += 1;
    this.beginGesture();
  }

  /** Commence le premier geste qui reste ; faux s'il n'en reste pas. */
  private beginGesture(): boolean {
    const [gesture, following] = this.gestures;
    if (gesture) this.stage.begin(gesture, following);
    return gesture !== undefined;
  }
}
