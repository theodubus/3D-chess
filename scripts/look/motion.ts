// Ce que disent les mouvements des joueurs, mesurés image par image : où une tête ou un dos se balance, où une main fait un
// détour, où un coude monte, où un poignet ou un doigt se casse. Rien ici ne connaît la scène : elle donne des instants.
import type { Color } from 'chess.js';
import type { Vector3 } from 'three';

type Side = 'right' | 'left';

/** Les angles d'un doigt, en degrés : de sa base avec l'axe de la main, puis de ses deux plis. */
export type Folds = readonly [base: number, first: number, second: number];

/** Un bras à un instant : ses points, en mètres, vus de la place du joueur, et ses angles, en degrés. */
export interface ArmAt {
  shoulder: Vector3;
  elbow: Vector3;
  hand: Vector3;
  wrist: number;
  /** Les cinq doigts, le pouce d'abord. */
  fingers: readonly Folds[];
}

/** Un corps à un instant ; vu de sa place, il regarde vers les z négatifs. */
export type BodyAt = Record<'head' | 'back', Vector3> & Record<Side, ArmAt>;

/** Les deux joueurs à un instant. */
export interface Instant {
  seconds: number;
  /** Le demi-coup qui se joue, ou qui vient de se jouer. */
  at: string;
  bodies: Record<Color, BodyAt>;
  /** La main qui joue, la pièce qu'elle tient, et où est cette pièce. */
  playing: { color: Color; side: Side; holding: string | undefined; piece?: Vector3 | undefined } | undefined;
}

/**
 * Ce qui se mesure, au-delà de quoi un demi-coup se nomme, et dans quelle unité. Une limite n'est pas un défaut : elle dit
 * ce qui se regarde en planche.
 */
export const MEASURES = {
  // Un recul de moins d'une demi-seconde, aussitôt repris, et plus que n'en fait une respiration.
  'La tête va et vient': { most: 20, unit: 'mm' },
  'Le dos va et vient': { most: 20, unit: 'mm' },
  // Neuf trajets sur dix font moins de huit millimètres de détour ; Théo en a vu un de cent, à 4. fxg7.
  // La pièce qu'elle tient peut en faire un, comme la tour qui contourne le roi : seul compte ce que la main y ajoute.
  'La main qui joue fait un détour': { most: 25, unit: 'mm' },
  // Ce qu'elle perd à s'éloigner de là où elle va : un arc qui s'en rapproche toujours, comme vers le menton, n'en est pas un.
  'L’autre main fait un détour': { most: 25, unit: 'mm' },
  'Une main redescend en chemin': { most: 25, unit: 'mm' },
  // Neuf fois sur dix, la tête va à moins de quarante centimètres par seconde (J-2026-12-30-T).
  'La tête va vite': { most: 100, unit: 'cm/s' },
  'Une main va vite': { most: 200, unit: 'cm/s' },
  'Un coude va vite': { most: 200, unit: 'cm/s' },
  // Une main qui vient de jouer finit son geste en rentrant : son coude ne compte qu'une fois qu'elle est arrivée.
  'Un bras qui ne joue pas lève le coude': { most: 0.2, unit: 's' },
  // Autant que le demandent, au plus, les gestes de tous les jours (Ryu et al., 1991).
  'Un poignet se casse': { most: 60, unit: '°' },
  // Au-delà de ce que plie une vraie main ; cinq degrés de plus ne se voient pas.
  'Un doigt se plie trop': { most: 5, unit: '°' },
} as const;
export type MeasureName = keyof typeof MEASURES;

/** Le pire d'une mesure dans un demi-coup, pour un joueur. */
export interface Finding {
  measure: MeasureName;
  at: string;
  who: string;
  amount: number;
  detail: string;
}

/** Ce que rend une partie entière ; chaque constat y nomme son demi-coup comme on l'écrit, et son rang. */
export interface GameMotion {
  name: string;
  plies: number;
  findings: (Finding & { ply: number })[];
}

const AXES = [['x', 'de côté'], ['y', 'en hauteur'], ['z', 'd’avant en arrière']] as const;
const SIDES = [['right', 'main droite'], ['left', 'main gauche']] as const;
const PLAYERS = [['w', 'blancs'], ['b', 'noirs']] as const;

// Jusqu'où va chaque articulation d'une main, en degrés, à la base puis aux deux plis : passé cela, le doigt a l'air cassé.
// Cinquante et quatre-vingts aux deux plis d'un vrai pouce (AAOS), cent au premier pli des doigts (AMA) ; dix et cinq de plus
// ici, ce que demandent un instant une main ouverte autour d'une tour, et des doigts qui se replient sous la paume. À la
// base, quatre-vingt-dix : un doigt n'y repart jamais vers le poignet.
const FINGERS = [
  { name: 'pouce', most: [90, 60, 80] },
  ...['index', 'majeur', 'annulaire', 'auriculaire'].map((name) => ({ name, most: [90, 105, 80] })),
] as const;
const JOINTS = ['à la base', 'au premier pli', 'au second pli'];

// Un aller et retour plus long que cela, en secondes, est un geste voulu : se pencher, puis revenir. Et qui repart plus tard
// que cela s'est arrêté : c'est un autre geste.
const BRIEF = 0.5;
// Une vitesse se lit sur trois images ; plus écartées que cela, en secondes, les deux joueurs ne faisaient que respirer.
const SPAN = { images: 3, longest: 0.1 };
// Une main est arrivée quand elle va moins vite que cela, en mètres par seconde, aussi longtemps, en secondes : au milieu
// d'un demi-tour, elle ne s'arrête qu'un instant.
const STILL = { speed: 0.02, seconds: 0.1 };

/** Un aller et retour bref : à quelle place de la suite il commence, de combien elle recule, puis repart. */
export interface Wobble {
  start: number;
  back: number;
  again: number;
}

/**
 * Les allers et retours d'une valeur, de `least` au moins à chaque fois : le recul prend moins d'une demi-seconde, et elle
 * repart d'autant en moins d'une demi-seconde.
 */
export function wobbles(values: readonly number[], seconds: readonly number[], least: number): Wobble[] {
  const valueAt = (index: number) => values[index] ?? 0;
  const secondsBetween = (from: number, to: number) => (seconds[to] ?? 0) - (seconds[from] ?? 0);
  // Où elle fait demi-tour, une fois qu'elle s'en est assez éloignée.
  const turns: number[] = [];
  let [way, edge] = [0, 0];
  for (let index = 1; index < values.length; index += 1) {
    const gone = valueAt(index) - valueAt(edge);
    if (way * gone > 0) edge = index;
    if (way * gone > 0 || Math.abs(gone) < least) continue;
    turns.push(edge);
    way = Math.sign(gone);
    edge = index;
  }
  turns.push(edge);
  const found: Wobble[] = [];
  // Le premier « demi-tour » est le départ, et le dernier l'arrivée.
  for (let turn = 1; turn < turns.length - 2; turn += 1) {
    const [from = 0, to = 0, next = 0] = turns.slice(turn, turn + 3);
    const again = values.findIndex((value, index) => index > to && Math.abs(value - valueAt(to)) >= least);
    if (secondsBetween(from, to) >= BRIEF || secondsBetween(to, again) >= BRIEF) continue;
    found.push({ start: from, back: Math.abs(valueAt(to) - valueAt(from)), again: Math.abs(valueAt(next) - valueAt(to)) });
  }
  return found;
}

/** De combien ce chemin, vu d'en haut, est plus long que la ligne droite, et de combien il revient en arrière. */
export function detourOf(path: readonly Vector3[]): { more: number; back: number } {
  const [first, last] = [path[0], path.at(-1)];
  if (!first || !last) return { more: 0, back: 0 };
  let [length, along] = [0, 0];
  for (const [index, { x, z }] of path.entries()) {
    const before = path[index - 1] ?? first;
    length += Math.hypot(x - before.x, z - before.z);
    along += Math.abs(z - before.z);
  }
  return { more: length - Math.hypot(last.x - first.x, last.z - first.z), back: (along - Math.abs(last.z - first.z)) / 2 };
}

/** Ce qu'un chemin, vu d'en haut, perd à s'éloigner de son arrivée : ce qu'il s'en éloigne, et autant pour en revenir. */
export function lostOn(path: readonly Vector3[]): number {
  const last = path.at(-1);
  if (!last) return 0;
  const left = path.map(({ x, z }) => Math.hypot(last.x - x, last.z - z));
  return left.reduce((lost, distance, index) => lost + 2 * Math.max(0, distance - (left[index - 1] ?? distance)), 0);
}

/** De combien une hauteur redescend avant de remonter ; 0 si elle ne fait que monter, puis descendre. */
export function dipOf(heights: readonly number[]): number {
  const top = Math.max(...heights);
  const travelled = heights.reduce((sum, height, index) => sum + Math.abs(height - (heights[index - 1] ?? height)), 0);
  return (travelled - (top - (heights[0] ?? top)) - (top - (heights.at(-1) ?? top))) / 2;
}

/** Un trajet d'une main ; `playing` si elle joue. */
export interface HandTrip {
  playing: boolean;
  instants: readonly Instant[];
}

/** Les trajets d'une main : d'un arrêt au suivant, ou d'une pièce prise ou lâchée à la suivante. */
export function tripsOf(instants: readonly Instant[], color: Color, side: Side): HandTrip[] {
  const trips: HandTrip[] = [];
  let trip: Instant[] = [];
  let still = 0;
  const plays = ({ playing }: Instant) => playing?.color === color && playing.side === side;
  const holds = (instant: Instant) => (plays(instant) ? instant.playing?.holding : undefined);
  const end = () => {
    // Elle ne joue plus au dernier instant, quand elle rentre.
    if (trip.length > 1) trips.push({ playing: trip.slice(0, -1).some(plays), instants: trip });
    trip = [];
    still = 0;
  };
  for (const instant of instants) {
    const before = trip.at(-1);
    if (before) {
      trip.push(instant);
      const passed = instant.seconds - before.seconds;
      const gone = instant.bodies[color][side].hand.distanceTo(before.bodies[color][side].hand);
      still = gone < STILL.speed * passed ? still + passed : 0;
      if (holds(instant) !== holds(before) || still > STILL.seconds) end();
    }
    // L'instant où la main prend ou lâche une pièce finit un trajet, et commence le suivant.
    if (trip.length === 0) trip.push(instant);
  }
  end();
  return trips;
}

/** Ce que ces mouvements ont de plus fort : le pire de chaque mesure, par joueur et par demi-coup, dans l'ordre. */
export function findingsIn(instants: readonly Instant[]): Finding[] {
  const worst = new Map<string, Finding>();
  const note = (finding: Finding) => {
    const key = [finding.measure, finding.at, finding.who].join('|');
    if (finding.amount > (worst.get(key)?.amount ?? 0)) worst.set(key, finding);
  };
  for (const player of PLAYERS) {
    noteBody(instants, player, note);
    for (const side of SIDES) noteArm(instants, player, side, note);
  }
  return [...worst.values()].sort((one, other) => other.amount - one.amount);
}

type Note = (finding: Finding) => void;
type Player = (typeof PLAYERS)[number];

function noteBody(instants: readonly Instant[], [color, who]: Player, note: Note): void {
  const seconds = instants.map((instant) => instant.seconds);
  for (const [part, measure] of [['head', 'La tête va et vient'], ['back', 'Le dos va et vient']] as const) {
    for (const [axis, way] of AXES) {
      const values = instants.map(({ bodies }) => 1000 * bodies[color][part][axis]);
      for (const { start, back, again } of wobbles(values, seconds, MEASURES[measure].most)) {
        const detail = `${way}, ${back.toFixed(0)} puis ${again.toFixed(0)}`;
        note({ measure, at: instants[start]?.at ?? '', who, amount: Math.min(back, again), detail });
      }
    }
  }
  noteSpeed(instants, 'La tête va vite', who, '', ({ bodies }) => bodies[color].head, note);
}

function noteArm(instants: readonly Instant[], [color, who]: Player, [side, name]: (typeof SIDES)[number], note: Note): void {
  noteSpeed(instants, 'Une main va vite', who, name, ({ bodies }) => bodies[color][side].hand, note);
  noteSpeed(instants, 'Un coude va vite', who, name, ({ bodies }) => bodies[color][side].elbow, note);

  // Les instants où elle joue, et ceux où elle rentre juste après.
  const gestures = new Set<Instant>();
  let played = false;
  for (const { playing, instants: trip } of tripsOf(instants, color, side)) {
    const [first, last] = [trip[0], trip.at(-1)];
    if (!first || !last) continue;
    if (playing || played) for (const instant of trip) gestures.add(instant);
    played = playing;
    const path = trip.map(({ bodies }) => bodies[color][side].hand);
    const { more, back } = detourOf(path);
    const lasted = `en ${(last.seconds - first.seconds).toFixed(2)} s`;
    const holding = trip[1]?.playing?.holding;
    const doing = !playing ? '' : holding ? ', une pièce en main' : last.playing?.holding ? ', vers une pièce' : ', au retour';
    const measure = playing ? 'La main qui joue fait un détour' : 'L’autre main fait un détour';
    const detail = `${name}${doing}, dont ${(2000 * back).toFixed(0)} d’avant en arrière, ${lasted}`;
    const piece = holding ? detourOf(trip.flatMap(({ playing: now }) => now?.piece ?? [])).more : 0;
    note({ measure, at: first.at, who, amount: 1000 * (playing ? more - piece : lostOn(path)), detail });
    const dip = 1000 * dipOf(path.map(({ y }) => y));
    note({ measure: 'Une main redescend en chemin', at: first.at, who, amount: dip, detail: `${name}${doing}, ${lasted}` });
  }

  const raised = new Map<string, number>();
  instants.forEach((instant, index) => {
    const { seconds, at, bodies } = instant;
    const { elbow, shoulder, wrist, fingers } = bodies[color][side];
    note({ measure: 'Un poignet se casse', at, who, amount: wrist, detail: name });
    fingers.forEach((folds, finger) => {
      folds.forEach((fold, joint) => {
        const detail = `${name}, ${FINGERS[finger]?.name ?? ''} ${JOINTS[joint] ?? ''}, ${fold.toFixed(0)}° en tout`;
        note({ measure: 'Un doigt se plie trop', at, who, amount: fold - (FINGERS[finger]?.most[joint] ?? 0), detail });
      });
    });
    if (elbow.y <= shoulder.y || gestures.has(instant)) return;
    raised.set(at, (raised.get(at) ?? 0) + seconds - (instants[index - 1]?.seconds ?? seconds));
  });
  for (const [at, amount] of raised) note({ measure: 'Un bras qui ne joue pas lève le coude', at, who, amount, detail: name });
}

function noteSpeed(
  instants: readonly Instant[],
  measure: MeasureName,
  who: string,
  detail: string,
  pointOf: (instant: Instant) => Vector3,
  note: Note,
): void {
  instants.forEach((instant, index) => {
    const before = instants[index - SPAN.images];
    if (!before || instant.seconds - before.seconds > SPAN.longest) return;
    const gone = pointOf(instant).distanceTo(pointOf(before));
    note({ measure, at: instant.at, who, amount: (100 * gone) / (instant.seconds - before.seconds), detail });
  });
}

/** Le compte rendu d'une ou plusieurs parties : pour chaque mesure, ce qui passe la limite, ou le pire si rien ne la passe. */
export function reportOf(games: readonly (GameMotion & { game: number })[], most: number): string {
  const lines: string[] = [];
  for (const [measure, { most: limit, unit }] of Object.entries(MEASURES)) {
    const found = games
      .flatMap(({ name, game, findings }) => findings.filter((one) => one.measure === measure).map((one) => ({ ...one, name, game })))
      .sort((one, other) => other.amount - one.amount);
    const past = found.filter(({ amount }) => amount > limit);
    const written = ({ amount, name, at, who, detail, game, ply }: (typeof found)[number]) =>
      `${amount.toFixed(unit === 's' ? 2 : 0)} ${unit}, ${name}, ${at}, ${who}${detail && ` : ${detail}`} (--game ${String(game)} --ply ${String(ply)})`;
    if (past.length === 0) {
      lines.push(`${measure} : rien au-delà de ${String(limit)} ${unit}${found[0] ? ` ; au pire, ${written(found[0])}` : ''}`, '');
      continue;
    }
    lines.push(`${measure}, au-delà de ${String(limit)} ${unit} : ${String(past.length)}`);
    lines.push(...past.slice(0, most).map((one) => `  ${written(one)}`));
    if (past.length > most) lines.push(`  … et ${String(past.length - most)} de moins`);
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}
