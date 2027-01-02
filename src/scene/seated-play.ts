import type { Color } from 'chess.js';
import type { Aside } from '../game/aside';
import type { Gesture } from '../game/gestures';
import type { Stage } from '../game/playback';
import type { Position } from '../game/position';
import { STEP_SECONDS, StepClock } from '../game/steps';
import type { Side } from './arm';
import type { Body, Posture } from './body';
import type { Hold } from './hold';
import type { PieceMesh, PieceSet } from './pieces';
import { type Search, Searches } from './search';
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
  hold: Hold;
  /** Faux tant qu'elle y va : la pièce l'attend, et rien ne bouge avant qu'elle la tienne. */
  held: boolean;
}

/** Un demi-coup cherché avant de commencer, pendant que les mains du précédent rentrent. */
interface Foreseen {
  /** Son premier geste, que les pièces ont déjà commencé. */
  gesture: Gesture;
  color: Color;
  /** Chaque place, et ce qu'elle sera quand il commencera. */
  seats: readonly { now: Seat; then: Seat }[];
  /** Dans combien de pas il commence. */
  due: number;
  /** Ce qu'y fera la main qui joue, une fois trouvé. */
  lead: Lead | undefined;
}

/**
 * Une partie jouée à la main par deux personnes assises : elles mènent les pièces de leur couleur.
 * Les pièces suivent leur trajet, et la main suit la pièce. Tant qu'une place est vide, ses pièces
 * se déplacent seules.
 */
export class SeatedPlay implements Stage {
  /** Combien de fois plus vite que la main : ce que `live` fait passer aux mains qui rentrent. */
  speed = 1;
  /** Vrai si les mains cherchent leur chemin quand `think` leur en laisse le temps ; sinon, d'une traite. */
  unhurried = false;
  private readonly searches = new Searches();
  /** La recherche du coup prévu : elle prend le temps que les autres laissent, et n'arrête rien. */
  private later = new Searches();
  private foreseen: Foreseen | undefined;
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
    return this.searches.pending || this.lead !== undefined || Object.values(this.seats).some(({ moving }) => moving);
  }

  /**
   * Laisse les mains chercher leur chemin, au moins un essai, puis jusqu'à ce que `late` le dise. Vrai si elles
   * l'ont trouvé : d'ici là, le jeu attend.
   */
  think(late: () => boolean): boolean {
    if (!this.searches.advance(late)) return false;
    if (!late()) this.later.advance(late);
    return true;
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

  /** De combien se penche le dos de qui est assis de ce côté, en degrés. */
  leanOf(color: Color): number | undefined {
    return this.seats[color]?.lean;
  }

  show(position: Position, aside: Aside, turn: Color = 'w', follows = false): void {
    this.searches.advance();
    const { lead } = this;
    this.later = new Searches();
    this.foreseen = undefined;
    this.pieces.show(position, aside);
    this.lead = undefined;
    this.toMove = turn;
    if (follows) {
      // La main qui portait une pièce l'a déjà posée : elle rentre.
      if (lead) this.search(this.leave(lead));
      return;
    }
    this.breathing = 0;
    for (const seat of Object.values(this.seats)) seat.settle();
  }

  expect(gesture: Gesture, following: Gesture | undefined, steps: number): void {
    this.search(this.foresee(gesture, following, steps));
  }

  begin(gesture: Gesture, following?: Gesture): void {
    this.searches.advance();
    this.more = following !== undefined;
    // Le second geste d'une prise : la main mène déjà les deux.
    if (this.pieces.leads(gesture)) {
      this.pieces.begin(gesture);
      return;
    }
    const { foreseen } = this;
    this.foreseen = undefined;
    const known = foreseen?.gesture === gesture ? foreseen : undefined;
    const color = known ? known.color : this.pieces.moverOf(gesture, following);
    const seat = color && this.seats[color];
    this.toMove = color === 'w' ? 'b' : 'w';
    if (!known) this.pieces.begin(gesture, following, seat !== undefined);
    if (!seat) return;

    seat.habits.play();
    const side = sideFor(gesture, following);
    this.search(known ? this.confirm(known, seat, side) : this.launch(this.plan(seat, side, this.lead)));
  }

  step(): boolean {
    this.searches.advance();
    const { lead } = this;
    if (lead && !lead.held) {
      lead.held = lead.seat.follow(lead.side);
      return false;
    }

    const done = this.pieces.step();
    if (!lead) return done;
    lead.seat.hold(lead.side, lead.mesh, lead.hold);
    if (this.pieces.inAir.includes(lead.mesh)) return done;
    // Elle vient de poser la pièce qui prend : reste l'autre, à côté.
    if (!done) this.search(this.launch(this.seek(lead.seat, lead.side, lead.mesh)));
    else if (!this.more) this.search(this.leave(lead));
    return done;
  }

  /** Fait passer ce temps réel, en secondes, sur ce qui n'attend pas le geste en cours. */
  live(seconds: number): void {
    this.breathe(seconds);
    this.search(this.pass(this.clocks.play.take(seconds * this.speed), this.clocks.life.take(seconds)));
  }

  /**
   * Fait passer ce temps réel, en secondes, sur la seule respiration, et sur un dos qui se laisse aller : ils
   * n'attendent pas les mains qui cherchent.
   */
  breathe(seconds: number): void {
    this.breathing += seconds;
    for (const seat of Object.values(this.seats)) seat.recline(seconds, this.lead?.held && this.lead.seat === seat);
  }

  /** Donne aux corps leur posture du moment : une fois par image, juste avant de la dessiner. */
  pose(): void {
    for (const { color, posture, body, sunk } of Object.values(this.seats)) {
      const breaths = this.breathing / BREATH.seconds + BREATH.ahead[color];
      body.pose({ ...posture, breath: 0.5 - 0.5 * Math.cos(2 * Math.PI * breaths) }, sunk);
    }
  }

  /** Mène cette recherche après celles qui restent ; un premier essai, qui suffit s'il n'y a rien à chercher. */
  private search(search: Search<void>): void {
    this.searches.add(search);
    this.searches.advance(() => this.unhurried);
  }

  /** Fait passer tant de pas du jeu, et tant de la vie, sur les mains et sur qui ne joue pas. */
  private *pass(played: number, lived: number): Search<void> {
    if (this.foreseen) this.foreseen.due -= played;
    for (const seat of Object.values(this.seats)) {
      for (let step = 0; step < played; step += 1) this.follow(seat);
      for (let step = 0; step < lived; step += 1) yield* this.idle(seat);
    }
  }

  /** Prépare ce demi-coup, qui commence dans tant de pas : les places telles qu'elles seront, puis ce qu'il y cherchera. */
  private *foresee(gesture: Gesture, following: Gesture | undefined, steps: number): Search<void> {
    // Après les mains qui rentrent : il part de là où elles vont.
    yield;
    const color = this.pieces.moverOf(gesture, following);
    if (!color || !this.seats[color]) return;
    const seats = Object.values(this.seats).map((now) => ({ now, then: now.foresee(steps) }));
    const [one, other] = seats;
    if (one && other) [one.then.rival, other.then.rival] = [other.then, one.then];
    const player = seats.find(({ then }) => then.color === color)?.then;
    if (!player) return;
    this.pieces.begin(gesture, following, true);
    player.habits.play();
    const foreseen: Foreseen = { gesture, color, seats, due: steps, lead: undefined };
    this.foreseen = foreseen;
    this.later.add(this.prepare(foreseen, player, sideFor(gesture, following)));
    if (!this.unhurried) this.later.advance();
  }

  private *prepare(foreseen: Foreseen, player: Seat, side: Side): Search<void> {
    foreseen.lead = yield* this.plan(player, side);
  }

  /** Commence le demi-coup prévu comme on l'a cherché ; si une main est partie entre-temps, tout se cherche à nouveau. */
  private *confirm(foreseen: Foreseen, seat: Seat, side: Side): Search<void> {
    while (!this.later.advance(() => true)) yield;
    const { seats, due, lead } = foreseen;
    const same = seats.length === Object.keys(this.seats).length && seats.every(({ now }) => this.seats[now.color] === now && now.steady);
    if (!lead || !same || due !== 0) {
      yield* this.launch(this.plan(seat, side));
      return;
    }
    for (const { now, then } of seats) now.adopt(then);
    this.lead = { ...lead, seat };
  }

  /** La main qui joue fera ce que trouve cette recherche. */
  private *launch(search: Search<Lead | undefined>): Search<void> {
    this.lead = (yield* search) ?? this.lead;
  }

  /**
   * Cherche ce que fait cette main au départ d'un geste ; `last`, ce qu'elle ou l'autre faisait. Une main au
   * menton revient à la table pendant que l'autre va chercher la pièce.
   */
  private *plan(seat: Seat, side: Side, last?: Lead): Search<Lead | undefined> {
    if (side === 'right') yield* seat.goHome('left');
    if (last && last.side !== side) yield* seat.goHome(last.side, last.mesh);
    return yield* this.seek(seat, side, last?.mesh);
  }

  /** Cherche comment la main prendra la première pièce en l'air ; `left` est celle qu'elle vient de poser. */
  private *seek(seat: Seat, side: Side, left?: PieceMesh): Search<Lead | undefined> {
    const [mesh] = this.pieces.inAir;
    if (!mesh) return undefined;
    // Les autres mains d'abord : celle-ci cherche son chemin là où elles ne seront plus.
    if (seat.rival) yield* seat.rival.makeWay(seat, side, mesh);
    yield* seat.makeRoom(side, mesh);
    const hold = yield* seat.seek(side, mesh, left);
    return { seat, side, mesh, hold, held: false };
  }

  /** Le coup est joué : toutes les mains rentrent, pendant que l'autre joueur commence peut-être. */
  private *leave({ seat, side, mesh }: Lead): Search<void> {
    // C'est le bon moment pour changer l'autre main de place : elle a tout le coup d'en face pour y être.
    seat.habits.pass(0, false);
    yield* seat.leave(side, mesh);
    if (seat.rival) for (const one of ['right', 'left'] as const) yield* seat.rival.goHome(one);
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
  private *idle(seat: Seat): Search<void> {
    const { lead } = this;
    // Les pièces d'un coup prévu sont prêtes à partir, mais rien ne bouge encore.
    const [moving] = this.foreseen ? [] : this.pieces.inAir;
    const quiet = !lead && !moving;
    if (lead?.seat !== seat) {
      // Qui va jouer dans un instant ne réfléchit plus, et sa main ne part pas ailleurs : elle ferait demi-tour en chemin.
      const soon = this.foreseen?.color === seat.color && this.foreseen.due >= 0;
      const ready = quiet && !soon;
      seat.habits.pass(STEP_SECONDS, ready && this.toMove === seat.color, ready && !seat.moving);
      if (quiet && !seat.moving) yield* seat.goHome('left');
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
