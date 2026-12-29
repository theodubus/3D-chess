import type { Color, PieceSymbol } from 'chess.js';
import { MathUtils, Vector3 } from 'three';
import type { Aside } from '../game/aside';
import type { Gesture } from '../game/gestures';
import type { Stage } from '../game/playback';
import type { Position } from '../game/position';
import { STEP_SECONDS } from '../game/steps';
import { BOARD } from './board';
import { type PieceMesh, type PieceSet, SHIFT_STEPS } from './pieces';
import type { Player, Pose, Posture } from './player';
import { TABLE } from './table';

/** Par où les doigts tiennent chaque pièce : à quelle hauteur, et sur quel rayon ; en mètres. */
export const HOLDS: Record<PieceSymbol, { height: number; radius: number }> = {
  p: { height: 0.037, radius: 0.0078 },
  n: { height: 0.045, radius: 0.008 },
  b: { height: 0.051, radius: 0.0086 },
  r: { height: 0.043, radius: 0.0125 },
  q: { height: 0.068, radius: 0.0095 },
  k: { height: 0.073, radius: 0.01 },
};

/**
 * Où la main attend, posée sur la table, à droite des pièces prises. Plus près du joueur, le
 * bras se plierait, et le coude partirait derrière le dos.
 */
export const REST = new Vector3(0.39, 0.757, 0.2);

// Le temps d'aller chercher une pièce et de revenir : un départ, puis tant par mètre.
const REACH = { least: 0.26, perMetre: 0.95 };
// De combien la main passe au-dessus de la ligne droite, en mètres, selon la distance.
const ARCH = { least: 0.02, perMetre: 0.16 };
// Le regard met ce temps à rejoindre ce qu'il cherche.
const GLANCE = 0.13;
const MIDDLE = new Vector3(0, TABLE.height + BOARD.thickness, 0);

/** Une main qui va d'un endroit à l'autre, en tant de pas. */
interface Reach {
  /** Vers la première pièce, qui attend ; vers la seconde d'une prise ; ou vers la table. */
  kind: 'first' | 'next' | 'home';
  from: Posture;
  to: PieceMesh | undefined;
  step: number;
  steps: number;
}

/**
 * Une partie jouée par quelqu'un : un joueur assis mène les pièces de sa couleur, à la
 * main ; celles de l'autre se déplacent encore seules. Les pièces suivent leur trajet
 * de toujours, et la main suit la pièce.
 */
export class SeatedPlay implements Stage {
  /** Ce que le corps a fait au dernier pas : un test y lit l'écart entre main et pièce. */
  pose: Pose;
  /** La pièce que tient la main, s'il y en a une. */
  holding: PieceMesh | undefined;
  private posture: Posture = resting();
  private reach: Reach | undefined;
  /** Vrai si la main a encore à faire dans ce coup, après ce geste. */
  private more = false;
  /** Vrai si le geste en cours est celui du joueur. */
  private leading = false;

  constructor(
    private readonly pieces: PieceSet,
    private readonly player: Player,
    private readonly color: Color = 'w',
  ) {
    this.pose = player.pose(this.posture);
  }

  show(position: Position, aside: Aside): void {
    this.pieces.show(position, aside);
    this.posture = resting();
    this.reach = undefined;
    this.holding = undefined;
    this.leading = false;
    this.pose = this.player.pose(this.posture);
  }

  begin(gesture: Gesture, following?: Gesture): void {
    this.more = following !== undefined;
    // Le second geste d'une prise : la main mène déjà les deux.
    if (this.pieces.leads(gesture)) {
      this.pieces.begin(gesture);
      return;
    }
    this.leading = this.pieces.moverOf(gesture, following) === this.color;
    this.pieces.begin(gesture, following, this.leading);
    if (this.leading) this.goTo('first', this.pieces.inAir[0]);
  }

  step(): boolean {
    const done = this.advance();
    this.look();
    this.pose = this.player.pose(this.posture);
    return done;
  }

  private advance(): boolean {
    if (!this.leading) return this.pieces.step();
    const { reach } = this;
    if (reach) {
      const there = this.follow(reach);
      if (there) this.arrive(reach);
      if (reach.kind === 'home' && there) this.leading = false;
      // La première pièce attend la main, et rien ne bouge plus quand elle rentre.
      if (reach.kind !== 'next') return there && reach.kind === 'home';
    }

    const done = this.pieces.step();
    if (this.holding) {
      this.posture.grip.copy(gripOf(this.holding));
      if (!this.pieces.inAir.includes(this.holding)) this.release();
    }
    if (!done || this.more) return done;
    this.goTo('home');
    return false;
  }

  /** La main est arrivée : elle tient la pièce, ou se repose. */
  private arrive({ to }: Reach): void {
    this.holding = to;
    this.reach = undefined;
  }

  /** La pièce est posée : la main la lâche, et passe à celle qu'elle vient de prendre. */
  private release(): void {
    this.holding = undefined;
    const [next] = this.pieces.inAir;
    if (next) this.goTo('next', next, SHIFT_STEPS);
  }

  private goTo(kind: Reach['kind'], to?: PieceMesh, steps?: number): void {
    const from = { ...this.posture, grip: this.posture.grip.clone() };
    const length = from.grip.distanceTo(to ? gripOf(to) : REST);
    const seconds = REACH.least + REACH.perMetre * length;
    this.holding = undefined;
    this.reach = { kind, from, to, step: 0, steps: steps ?? Math.ceil(seconds / STEP_SECONDS) };
  }

  /** Avance la main d'un pas vers ce qu'elle cherche ; vrai quand elle y est. */
  private follow(reach: Reach): boolean {
    reach.step += 1;
    const { from, to } = reach;
    const progress = reach.step / reach.steps;
    const travelled = MathUtils.smootherstep(progress, 0, 1);
    const target = to ? gripOf(to) : REST;
    const length = from.grip.distanceTo(target);
    const grip = from.grip.clone().lerp(target, travelled);
    // Elle monte vite et redescend sur la pièce : les doigts ne balaient pas les voisines.
    grip.y += (ARCH.least + ARCH.perMetre * length) * Math.sin(Math.PI * travelled) ** 0.75;
    this.posture = {
      ...this.posture,
      grip,
      flat: MathUtils.lerp(from.flat, to ? 0 : 1, travelled),
      open: fingersAt(progress, from.open, to ? 0 : 0.3),
      held: MathUtils.lerp(from.held, to ? HOLDS[to.piece.type].radius : 0.008, travelled),
    };
    return reach.step === reach.steps;
  }

  /** Le regard suit la main du joueur, ou la pièce de l'autre, puis revient à l'échiquier. */
  private look(): void {
    const [other] = this.pieces.inAir;
    const at = this.leading ? this.posture.grip : other ? gripOf(other) : MIDDLE;
    const share = 1 - Math.exp(-STEP_SECONDS / GLANCE);
    this.posture = { ...this.posture, gaze: this.posture.gaze.clone().lerp(at, share) };
  }
}

/** L'ouverture des doigts pendant un trajet : ils s'écartent en partant, se ferment à la fin. */
function fingersAt(progress: number, from: number, to: number): number {
  const opened = MathUtils.lerp(from, 1, MathUtils.smoothstep(progress, 0, 0.25));
  return MathUtils.lerp(opened, to, MathUtils.smoothstep(progress, 0.75, 1));
}

function resting(): Posture {
  return { grip: REST.clone(), flat: 1, open: 0.3, held: 0.008, gaze: MIDDLE.clone() };
}

/** Par où se tient cette pièce, là où elle est, dans le repère de la scène. */
export function gripOf({ piece, position }: PieceMesh): Vector3 {
  return position.clone().setY(TABLE.height + position.y + HOLDS[piece.type].height);
}
