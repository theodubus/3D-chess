import type { Color } from 'chess.js';
import type { Aside } from '../game/aside';
import type { Gesture } from '../game/gestures';
import type { Stage } from '../game/playback';
import type { Position } from '../game/position';
import { STEP_SECONDS, StepClock } from '../game/steps';
import type { Side } from './arm';
import type { Body, Posture } from './body';
import type { Grasp } from './grasp';
import type { PieceMesh, PieceSet } from './pieces';
import { Seat, gripOf } from './seat';

// Le regard met ce temps, en secondes, à rejoindre ce qui bouge, ou ce sur quoi il erre.
const GLANCE = { moving: 0.15, idle: 0.35 };
/** Le temps d'une respiration, en secondes, et son avance chez les noirs : pas toutes deux ensemble. */
const BREATH = { seconds: 3.8, ahead: { w: 0, b: 0.43 } } as const;

/** Ce que fait la main qui joue. */
interface Lead {
  seat: Seat;
  side: Side;
  /** La pièce qu'elle tient, ou qu'elle va prendre, et comment. */
  mesh: PieceMesh;
  grasp: Grasp;
  /** Faux tant qu'elle y va : la pièce l'attend, et rien ne bouge avant qu'elle la tienne. */
  held: boolean;
}

/**
 * Une partie jouée à la main par deux personnes assises : elles mènent les pièces de leur couleur.
 * Les pièces suivent leur trajet, et la main suit la pièce. Tant qu'une place est vide, ses pièces
 * se déplacent seules.
 */
export class SeatedPlay implements Stage {
  /** Combien de fois plus vite que la main : ce que `live` fait passer aux mains qui rentrent. */
  speed = 1;
  private readonly seats: Partial<Record<Color, Seat>> = {};
  private lead: Lead | undefined;
  /** Vrai si la main a encore à faire dans ce coup, après ce geste. */
  private more = false;
  /** Le temps du jeu, à sa vitesse, et celui de la vie, qui va toujours pareil. */
  private readonly clocks = { play: new StepClock(), life: new StepClock() };
  /** À qui de jouer, une fois le coup en cours joué. */
  private toMove: Color = 'w';
  /** Le temps passé à respirer, en secondes. */
  private breathing = 0;

  constructor(private readonly pieces: PieceSet) {}

  /** Assied quelqu'un du côté de cette couleur ; un geste en cours finit sans lui. */
  seat(color: Color, body: Body): void {
    const seat = new Seat(color, body, this.pieces);
    const rival = this.seats[color === 'w' ? 'b' : 'w'];
    seat.rival = rival;
    if (rival) rival.rival = seat;
    this.seats[color] = seat;
    // Le contour des pièces se lit maintenant : au premier coup, il arrêterait l'image.
    this.pieces.solids();
  }

  /** Vrai dès que quelqu'un est assis : il respire, et l'image change à chaque instant. */
  get alive(): boolean {
    return this.seats.w !== undefined || this.seats.b !== undefined;
  }

  /** Vrai tant qu'une main va quelque part, même après le geste. */
  get busy(): boolean {
    return this.lead !== undefined || Object.values(this.seats).some(({ moving }) => moving);
  }

  /** La main qui joue, et la pièce qu'elle tient. */
  get leading(): { color: Color; side: Side; holding: PieceMesh | undefined } | undefined {
    if (!this.lead) return undefined;
    const { seat, side, mesh, held } = this.lead;
    return { color: seat.color, side, holding: held ? mesh : undefined };
  }

  /** Ce que fait le corps assis de ce côté, vu de sa place. */
  postureOf(color: Color): Posture | undefined {
    return this.seats[color]?.posture;
  }

  show(position: Position, aside: Aside, turn: Color = 'w', follows = false): void {
    const { lead } = this;
    this.pieces.show(position, aside);
    this.lead = undefined;
    this.toMove = turn;
    if (follows) {
      // La main qui portait une pièce l'a déjà posée : elle rentre.
      if (lead) this.leave(lead);
      return;
    }
    this.breathing = 0;
    for (const seat of Object.values(this.seats)) seat.settle();
  }

  begin(gesture: Gesture, following?: Gesture): void {
    this.more = following !== undefined;
    // Le second geste d'une prise : la main mène déjà les deux.
    if (this.pieces.leads(gesture)) {
      this.pieces.begin(gesture);
      return;
    }
    const color = this.pieces.moverOf(gesture, following);
    const seat = color && this.seats[color];
    this.toMove = color === 'w' ? 'b' : 'w';
    this.pieces.begin(gesture, following, seat !== undefined);
    if (!seat) return;

    seat.habits.play();
    const side = sideFor(gesture, following);
    // Une main au menton revient à la table pendant que l'autre va chercher la pièce.
    if (side === 'right') seat.goHome('left');
    if (this.lead && this.lead.side !== side) seat.goHome(this.lead.side, this.lead.mesh);
    this.seek(seat, side, this.lead?.mesh);
  }

  step(): boolean {
    const { lead } = this;
    if (lead && !lead.held) {
      lead.held = lead.seat.follow(lead.side);
      return false;
    }

    const done = this.pieces.step();
    if (!lead) return done;
    lead.seat.hold(lead.side, lead.mesh, lead.grasp);
    if (this.pieces.inAir.includes(lead.mesh)) return done;
    // Elle vient de poser la pièce qui prend : reste l'autre, à côté.
    if (!done) this.seek(lead.seat, lead.side, lead.mesh);
    else if (!this.more) this.leave(lead);
    return done;
  }

  /** Fait passer ce temps réel, en secondes, sur ce qui n'attend pas le geste en cours. */
  live(seconds: number): void {
    this.breathing += seconds;
    const [played, lived] = [this.clocks.play.take(seconds * this.speed), this.clocks.life.take(seconds)];
    for (const seat of Object.values(this.seats)) {
      for (let step = 0; step < played; step += 1) this.follow(seat);
      for (let step = 0; step < lived; step += 1) this.idle(seat);
    }
  }

  /** Donne aux corps leur posture du moment : une fois par image, juste avant de la dessiner. */
  pose(): void {
    for (const { color, posture, body } of Object.values(this.seats)) {
      const breaths = this.breathing / BREATH.seconds + BREATH.ahead[color];
      body.pose({ ...posture, breath: 0.5 - 0.5 * Math.cos(2 * Math.PI * breaths) });
    }
  }

  /** La main va prendre la première pièce en l'air ; `left` est celle qu'elle vient de poser. */
  private seek(seat: Seat, side: Side, left?: PieceMesh): void {
    const [mesh] = this.pieces.inAir;
    if (!mesh) return;
    // Les autres mains d'abord : celle-ci cherche son chemin là où elles ne seront plus.
    seat.rival?.makeWay(seat, side, mesh);
    seat.makeRoom(side, mesh);
    const grasp = seat.seek(side, mesh, left);
    this.lead = { seat, side, mesh, grasp, held: false };
  }

  /** Le coup est joué : toutes les mains rentrent, pendant que l'autre joueur commence peut-être. */
  private leave({ seat, side, mesh }: Lead): void {
    seat.leave(side, mesh);
    for (const one of ['right', 'left'] as const) seat.rival?.goHome(one);
    this.lead = undefined;
  }

  /** Un pas des mains qui ne mènent pas de pièce : elles vont où elles allaient. */
  private follow(seat: Seat): void {
    const { lead } = this;
    for (const side of ['right', 'left'] as const) {
      if (lead?.seat !== seat || lead.side !== side) seat.follow(side);
    }
  }

  /** Un pas de la vie de qui ne joue pas : sa main change de place, et son regard suit le jeu ou erre. */
  private idle(seat: Seat): void {
    const { lead } = this;
    const [moving] = this.pieces.inAir;
    const quiet = !lead && !moving;
    if (lead?.seat !== seat) {
      seat.habits.pass(STEP_SECONDS, quiet && this.toMove === seat.color);
      if (quiet && !seat.moving) seat.goHome('left');
    }
    let at = seat.see(seat.habits.gaze);
    if (lead) at = lead.seat.see(lead.seat.posture[lead.side].grip);
    else if (moving) at = gripOf(moving, moving.position);
    // La main qui va au menton, ou en vient, suit la tête : celle-ci attend pour se tourner.
    if (seat.moving && seat.posture.left.chin > 0) return;
    const share = 1 - Math.exp(-STEP_SECONDS / (quiet ? GLANCE.idle : GLANCE.moving));
    seat.posture.gaze.lerp(seat.see(at), share);
  }
}

/** La main gauche fait les promotions : elle seule atteint les pièces sorties de sa couleur. */
function sideFor(gesture: Gesture, following: Gesture | undefined): Side {
  const promoting =
    gesture.kind === 'place' ||
    following?.kind === 'place' ||
    (gesture.kind === 'move' && following?.kind === 'remove');
  return promoting ? 'left' : 'right';
}
