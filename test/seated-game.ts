import { MathUtils, Vector3 } from 'three';
import { expect } from 'vitest';
import { type Instant, MEASURES, detourOf, findingsIn, tripsOf } from '../scripts/look/motion';
import { type Game, type Ply, positionAfter } from '../src/game/pgn';
import { STEP_SECONDS } from '../src/game/steps';
import { PieceMesh, type PieceSet, createPieces } from '../src/scene/pieces';
import { BOARD, BOARD_SIDE } from '../src/scene/board';
import { TABLE } from '../src/scene/table';
import { instantOf } from './motion';
import { boneAt, wristAt } from './player-model';
import { KINDS, type SeatedTable } from './seated-table';

// Soixante mesures par seconde tant qu'une main va quelque part, dix quand les joueurs ne font que respirer.
const EVERY = { busy: 4, quiet: 24 };
/**
 * Ce qu'on tolère, en mètres. Trois millimètres : la pulpe d'un doigt contre la pièce qu'il prend, tient ou
 * lâche, ou contre sa voisine ; elle s'écrase d'autant, et cela ne se voit pas. Un bras contre un autre, rien.
 */
const TOLERATED = { things: 0.003, self: 0.003, trunk: 0.003, arms: 0, rival: 0 } as const;

/**
 * De combien un coude bouge au plus entre deux images d'un soixantième de seconde, en mètres. Une main va
 * jusqu'à trente-quatre millimètres ; le coude suit aussi l'épaule, un peu plus. Au-delà, il saute.
 */
const FASTEST_ELBOW = 0.045;

/**
 * Jusqu'où se casse un poignet qui tient une pièce, en degrés : autant que le demandent, au plus, les gestes de tous les
 * jours, cinquante-quatre degrés en flexion et soixante en extension (Ryu et al., 1991). Mesuré : 53 au pire, et 36 au
 * plus dans neuf coups sur dix ; avant T-0033, 120 et 75.
 */
export const MOST_BENT = 60;

/**
 * Jusqu'où il se plie dans les parties d'exemple, où le corps aide la main, en degrés (T-0048). Mesuré : 41 au pire ; avant,
 * 59 à 9… fxe6. À 20… Nxe7, Théo préfère l'ancien geste, à 48, au coude levé plus haut que l'épaule (D-0025).
 */
const HELPED = 45;
const SPARED: Record<string, number> = { '20b Nxe7': 50 };

/**
 * De combien une pièce emportée va plus vite en pointe qu'en moyenne : d'un seul élan, jamais deux fois (T-0049). Mesuré :
 * 1,56 ; avant, 2,4 à 20… Nxe7, où elle bondissait, s'arrêtait presque, puis repartait.
 */
const RUSH = 1.7;

/**
 * De combien la tête avance ou recule, en mètres, pour que cela compte comme un trajet : plus que ne fait une respiration,
 * deux centimètres au plus. Avant T-0035, à 4. fxg7, elle reculait de quarante-cinq millimètres puis avançait de soixante.
 */
const SWAY = 0.025;

/**
 * De combien la main qui joue, vide, allonge son chemin vu d'en haut, et revient sur ses pas, en mètres. Autant qu'en laisse
 * passer SWAY, pour l'un ; pour l'autre, un centimètre : moins que l'épaisseur d'un doigt, cela ne se voit pas. Mesuré :
 * 23 et 4 millimètres au pire ; avant T-0039, 144 et 94 à 20… Nxe7, 99 et 51 à 4. fxg7, où Théo a vu le bras reculer.
 */
const STRAY = { more: 0.025, back: 0.01 };

/** Où est chaque pièce sur l'échiquier. */
export function standing(pieces: PieceSet): string[] {
  return pieces.children
    .map((mesh) => (mesh instanceof PieceMesh ? `${mesh.name} ${mesh.position.toArray().join()}` : mesh.name))
    .sort();
}

/** Qui mène la partie : la lecture d'un PGN, ou une partie en direct. */
export interface Leader {
  readonly ply: Ply | undefined;
  advance(seconds: number): void;
}

/** Ce qu'une partie entière a montré, traversées mises à part : elles sont dans la table. */
interface Played {
  plies: number;
  /** Combien de pas une main a tenu une pièce. */
  led: number;
  /** Au plus près, l'écart entre les deux têtes, en mètres. */
  heads: number;
  /** Le plus grand bond d'un coude entre deux images, en mètres, et à quel moment. */
  elbows: { jump: number; at: string };
  /** L'angle du poignet qui tient une pièce, au pire de chaque demi-coup, en degrés. */
  wrists: Map<string, number>;
  /** Les allers de la tête de qui joue vers l'échiquier, à chaque demi-coup. */
  nods: Map<string, Nod>;
  /** Les pièces prises qu'on a poussées, et les demi-coups où la main a emporté l'autre d'abord. */
  pushes: Push[];
  takenFirst: string[];
  /** Les pièces prises qu'une main a emportées. */
  rides: Ride[];
  /** Où étaient les deux corps, à chaque mesure. */
  instants: Instant[];
}

/** Ce qu'a fait une pièce prise que l'autre pousse. */
interface Push {
  at: string;
  /** De combien elle a quitté l'échiquier, au pire, en mètres. */
  lifted: number;
  /** De combien elle s'écarte du sens du coup, en degrés. */
  astray: number;
  /** L'écart, quand elle part, avec la pièce ou la main qui vient la pousser, en mètres. */
  ahead: number;
}

/** Le voyage d'une pièce prise, de sa case à la table. */
interface Ride {
  at: string;
  mesh: PieceMesh;
  steps: number;
  /** Ce qu'elle a fait en tout, et au plus en un pas, en mètres. */
  gone: number;
  fastest: number;
}

/** Suit les pièces prises qu'une main emporte, pas à pas. */
class Rides {
  readonly seen: Ride[] = [];
  private readonly last = new Vector3();

  constructor(private readonly table: SeatedTable) {}

  look(at: string): void {
    const { leading } = this.table.play;
    const mesh = leading?.holding;
    if (!mesh || mesh.piece.color === leading.color) return;
    let ride = this.seen.at(-1);
    if (ride?.mesh !== mesh) {
      this.last.copy(mesh.position);
      ride = { at, mesh, steps: 0, gone: 0, fastest: 0 };
      this.seen.push(ride);
      return;
    }
    const by = this.last.distanceTo(mesh.position);
    ride.steps += 1;
    ride.gone += by;
    ride.fastest = Math.max(ride.fastest, by);
    this.last.copy(mesh.position);
  }
}

/** Combien de fois, dans un demi-coup, la tête de qui joue va vers l'échiquier, et combien de fois sa main l'y appelle. */
interface Nod {
  gone: number;
  /** Une fois, puis une de plus chaque fois que la main y revient après avoir posé une pièce sur la table. */
  called: number;
}

/** Suit la tête de qui joue, image après image. */
class Nods {
  readonly seen = new Map<string, Nod>();
  private last: { at: string; nod: Nod; out: boolean; edge: number; held: PieceMesh | undefined } | undefined;

  constructor(private readonly table: SeatedTable) {}

  look(at: string): void {
    const { leading } = this.table.play;
    if (!leading) return;
    const [body, turn] = leading.color === 'w' ? [this.table.white, 1] : [this.table.black, -1];
    const forward = -turn * boneAt(body, 'head').z;
    if (this.last?.at !== at) this.last = { at, nod: { gone: 0, called: 1 }, out: false, edge: forward, held: undefined };
    const { last } = this;
    this.seen.set(at, last.nod);
    if (leading.holding && leading.holding !== last.held) {
      const { x, z } = last.held?.position ?? new Vector3();
      if (Math.max(Math.abs(x), Math.abs(z)) > BOARD_SIDE / 2) last.nod.called += 1;
      last.held = leading.holding;
    }
    // Le bout du trajet en cours, puis le demi-tour, dès qu'elle s'en éloigne assez.
    last.edge = last.out ? Math.max(last.edge, forward) : Math.min(last.edge, forward);
    if (Math.abs(forward - last.edge) <= SWAY) return;
    last.out = !last.out;
    last.edge = forward;
    if (last.out) last.nod.gone += 1;
  }
}

/** Suit les prises, pas à pas. */
class Captures {
  readonly pushes: Push[] = [];
  readonly takenFirst: string[] = [];
  private push: (Push & { home: Vector3; from: Vector3 }) | undefined;
  private capture: { at: string; pushed: boolean } | undefined;

  constructor(private readonly table: SeatedTable) {}

  /** Un demi-coup commence. */
  begin(ply: Ply, at: string): void {
    this.end();
    const [first, second] = ply.gestures;
    // En passant, la pièce prise n'est pas sur la case d'arrivée : personne ne la pousse.
    const taking = first?.kind === 'remove' && second?.kind === 'move' && first.square === second.to;
    if (taking) this.capture = { at, pushed: false };
  }

  /** Le demi-coup est joué. */
  end(): void {
    if (this.capture && !this.capture.pushed) this.takenFirst.push(this.capture.at);
    this.capture = undefined;
  }

  look(): void {
    const { pieces, play } = this.table;
    const [taker, taken] = pieces.inAir;
    // Un coup préparé d'avance a déjà ses pièces en l'air ; seul compte celui que la main mène.
    if (!pieces.pushing || !this.capture || !taker || !taken || play.leading?.holding !== taker) {
      if (this.push) this.pushes.push(this.push);
      this.push = undefined;
      return;
    }
    this.capture.pushed = true;
    this.push ??= {
      at: this.capture.at,
      home: taken.position.clone(),
      from: taker.position.clone(),
      lifted: 0,
      astray: 0,
      ahead: NaN,
    };
    const { push } = this;
    const gone = taken.position.clone().sub(push.home);
    push.lifted = Math.max(push.lifted, Math.abs(taken.position.y - BOARD.thickness));
    if (gone.lengthSq() === 0) return;
    const way = push.home.clone().sub(push.from).setY(0);
    push.astray = MathUtils.radToDeg(way.angleTo(gone.setY(0)));
    if (Number.isNaN(push.ahead)) push.ahead = this.between(taker, taken);
  }

  /** L'écart entre la pièce poussée et ce qui la pousse : l'autre pièce, ou la main qui la tient ; en mètres. */
  private between(taker: PieceMesh, taken: PieceMesh): number {
    const { leading } = this.table.play;
    const apart = Math.hypot(taker.position.x - taken.position.x, taker.position.z - taken.position.z);
    const beside = apart - radiusOf(taker) - radiusOf(taken);
    if (!leading) return beside;
    this.table.play.pose();
    const turn = leading.color === 'w' ? 1 : -1;
    const seen = new Vector3();
    const reaches = (margin: number) => {
      const solid = this.table.pieces.solid(taken, taken.position, margin);
      let touched = false;
      this.table[leading.color === 'w' ? 'white' : 'black'].feel(leading.side, ({ x, y, z }) => {
        touched ||= solid(seen.set(turn * x, y - TABLE.height, turn * z)) > 0;
        return touched;
      });
      return touched;
    };
    const margins = Array.from({ length: 40 }, (_, index) => index / 1000);
    return Math.min(beside, margins.find(reaches) ?? Infinity);
  }
}

function radiusOf({ geometry }: PieceMesh): number {
  const { array } = geometry.getAttribute('position');
  let radius = 0;
  for (let at = 0; at < array.length; at += 3) radius = Math.max(radius, Math.hypot(array[at] ?? 0, array[at + 2] ?? 0));
  return radius;
}

/**
 * Joue une partie entière comme la page, pas à pas, et mesure ce qui se traverse. `goOn` dit si elle dure encore ;
 * ce qu'il attend, on l'attend. `landed` est appelé quand un demi-coup est joué, avec leur nombre, et quand le
 * premier commence. `crossings` à faux : seuls les mouvements se mesurent, et c'est bien plus vite.
 */
export async function playThrough(
  table: SeatedTable,
  leader: Leader,
  goOn: () => boolean | Promise<boolean>,
  landed: (plies: number, before: Ply | undefined) => void,
  crossings = true,
): Promise<Played> {
  const { play } = table;
  let [plies, led, heads] = [0, 0, Infinity];
  let before: Ply | undefined;
  const elbows = { jump: 0, at: '' };
  let bent: { step: number; at: Vector3[] } | undefined;
  const captures = new Captures(table);
  const rides = new Rides(table);
  const nods = new Nods(table);
  const wrists = new Map<string, number>();
  const instants: Instant[] = [];
  for (let step = 0; ; step += 1) {
    const more = goOn();
    if (!(typeof more === 'boolean' ? more : await more)) break;
    leader.advance(STEP_SECONDS);
    table.live();
    const { ply } = leader;
    if (ply && ply !== before) {
      landed(plies, before);
      plies += 1;
      before = ply;
      captures.begin(ply, nameOf(ply));
    }
    captures.look();
    if (ply) rides.look(nameOf(ply));
    if (play.leading?.holding) led += 1;
    if (step % (play.busy ? EVERY.busy : EVERY.quiet) > 0) continue;
    const at = ply ? nameOf(ply) : 'départ';
    if (crossings) table.measure(at);
    else play.pose();
    instants.push(instantOf(table, step * STEP_SECONDS, at));
    nods.look(at);
    heads = Math.min(heads, boneAt(table.white, 'head').distanceTo(boneAt(table.black, 'head')));
    const now = [table.white, table.black].flatMap((body) => ['forearmL', 'forearmR'].map((bone) => boneAt(body, bone)));
    // Deux mesures plus éloignées l'une de l'autre ne sont pas deux images de suite.
    const last = bent?.step === step - EVERY.busy ? bent.at : now;
    const jump = Math.max(...now.map((elbow, index) => elbow.distanceTo(last[index] ?? elbow)));
    if (jump > elbows.jump) Object.assign(elbows, { jump, at });
    bent = { step, at: now };
    if (!play.leading?.holding) continue;
    const { color, side } = play.leading;
    wrists.set(at, Math.max(wrists.get(at) ?? 0, wristAt(color === 'w' ? table.white : table.black, side)));
  }
  captures.end();
  const { pushes, takenFirst } = captures;
  return { plies, led, heads, elbows, wrists, nods: nods.seen, pushes, takenFirst, rides: rides.seen, instants };
}

/** Le nom d'un demi-coup dans les mesures. */
export function nameOf({ number, color, san }: Ply): string {
  return `${String(number)}${color} ${san}`;
}

/** Vérifie que la main vide va vers sa pièce, d'une pièce à l'autre et au repos, sans détour ni recul. */
function goesStraight(instants: readonly Instant[]): void {
  let between = 0;
  for (const color of ['w', 'b'] as const) {
    for (const side of ['right', 'left'] as const) {
      let held = false;
      for (const { playing, instants: trip } of tripsOf(instants, color, side)) {
        const [first, last] = [trip[0], trip.at(-1)];
        const from = held;
        // Le premier instant d'un trajet est celui où la main prend ou lâche une pièce.
        held = playing && first?.playing?.holding !== undefined;
        if (!playing || held || !first) continue;
        if (from && last?.playing?.holding) between += 1;
        const { more, back } = detourOf(trip.map(({ bodies }) => bodies[color][side].hand));
        expect(more, `la main fait un détour : ${first.at}`).toBeLessThan(STRAY.more);
        expect(back, `la main revient sur ses pas : ${first.at}`).toBeLessThan(STRAY.back);
      }
    }
  }
  // Une prise y passe d'une pièce à l'autre : sans aucune, rien ne serait mesuré.
  expect(between).toBeGreaterThan(3);
}

/**
 * Vérifie que rien ne passe les limites de `npm run look:motion` : aucune tête ne se balance ni ne part d'un coup, aucun bras
 * posé ne lève le coude, aucune main ne fait de boucle avec sa pièce. Sauf l'autre main, qui revient parfois sur ses pas pour
 * laisser passer le joueur d'en face (ADR-0029).
 */
function staysWithin(instants: readonly Instant[]): void {
  for (const { measure, at, who, amount, detail } of findingsIn(instants)) {
    if (measure === 'L’autre main fait un détour') continue;
    expect(amount, `${measure} : ${at}, ${who}, ${detail}`).toBeLessThanOrEqual(MEASURES[measure].most);
  }
}

/** Vérifie qu'aucun poignet n'en demande trop au corps, et que chaque pièce prise s'emporte d'un seul élan. */
export function playsSmoothly({ wrists, rides }: Played): void {
  for (const [at, angle] of wrists) expect(angle, `poignet : ${at}`).toBeLessThan(SPARED[at] ?? HELPED);
  expect(rides.length).toBeGreaterThan(3);
  for (const { at, steps, gone, fastest } of rides) expect((fastest * steps) / gone, `bondit : ${at}`).toBeLessThan(RUSH);
}

/** Vérifie qu'aucun poignet ne se casse, que le dos ne se balance pas, et que chaque pièce poussée glisse devant ce qui la pousse. */
export function playsNaturally({ plies, wrists, nods, pushes, instants }: Played): void {
  expect(wrists.size).toBe(plies);
  for (const [at, angle] of wrists) expect(angle, `poignet : ${at}`).toBeLessThan(MOST_BENT);
  expect(nods.size).toBe(plies);
  for (const [at, { gone, called }] of nods) expect(gone, `la tête se balance : ${at}`).toBeLessThanOrEqual(called);
  goesStraight(instants);
  staysWithin(instants);
  for (const { at, lifted, astray, ahead } of pushes) {
    expect(lifted, `quitte l'échiquier : ${at}`).toBeLessThan(1e-9);
    expect(astray, `s'écarte du coup : ${at}`).toBeLessThan(60);
    // Elle part une image avant le contact, le temps de prendre sa vitesse.
    expect(ahead, `part sans être touchée : ${at}`).toBeLessThan(0.012);
  }
}

/** La même chose, et vérifie que rien ne se traverse, qu'aucun coude ne saute, et qu'à chaque demi-coup l'échiquier est celui de chess.js. */
export async function playsCleanly(
  table: SeatedTable,
  game: Game,
  leader: Leader,
  goOn: () => boolean | Promise<boolean>,
): Promise<Played> {
  const now = (plies: number) => {
    expect(standing(table.pieces)).toEqual(standing(createPieces(positionAfter(game, plies))));
  };
  const played = await playThrough(table, leader, goOn, now);
  now(played.plies);
  for (const kind of KINDS) {
    const { depth, at } = table.worst[kind];
    expect(depth, `${kind} : ${at}`).toBeLessThanOrEqual(TOLERATED[kind]);
  }
  expect(played.elbows.jump, `un coude saute : ${played.elbows.at}`).toBeLessThan(FASTEST_ELBOW);
  playsNaturally(played);
  return played;
}
