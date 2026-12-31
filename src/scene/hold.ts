import { MathUtils } from 'three';
import type { Grasp } from './grasp';
import type { Search } from './search';

/** Entre quelles parts du trajet d'une pièce la main passe d'une prise à l'autre. */
export type Turning = readonly [from: number, to: number];

/** Comment une main tient une pièce du départ à l'arrivée : une prise pour la soulever, une pour la poser. */
export interface Hold {
  take: Grasp;
  put: Grasp;
  turning: Turning;
  /** De combien le dos se penche au départ et à l'arrivée, en degrés, une fois la tenue choisie. */
  leans?: readonly [from: number, to: number];
}

/** Ce que donne une tenue à un endroit : ce que le bras traverse, en mètres, et l'angle du poignet, en radians. */
export interface Felt {
  sum: number;
  strain: number;
  /** La part de `sum` que la main traverserait de même, où que soient le coude et le dos, si on la sait. */
  hand?: number;
}

/** Un endroit du trajet d'une pièce, et ce qu'y ferait la main. */
export interface Place {
  /** À quelle part du trajet, de 0 à 1. */
  share: number;
  /** Vrai si toutes les prises s'y essaient ; aux autres, entre eux, seules les meilleures tenues. */
  main: boolean;
  /** L'angle du poignet avec cette prise, pour chacune de ces hauteurs du coude, en radians. */
  strains: (grasp: Grasp, elbows: readonly number[]) => number[];
  /** Ce que donne cette tenue ; passé `enough`, ce que la main traverse ne se compte plus. */
  attempt: (hold: Hold, enough: number) => Felt;
}

/** Une prise, à une hauteur du coude près. */
type Hand = Omit<Grasp, 'elbow'>;

/** Ce qu'une recherche essaie : chaque main, avec chaque hauteur du coude. */
interface Choice {
  hands: readonly Hand[];
  elbows: readonly number[];
}

/** La prise d'une main qui prend une pièce sans y penser. */
const PLAIN: Grasp = { dive: 0.7, yaw: 0, elbow: -0.55 };
/** Le coude le plus bas, et le plus haut d'une prise ordinaire. */
const [LOW, HIGH] = [-1.05, 0.35];

/** Les prises ordinaires : la main plonge et tourne, puis le coude se lève. */
const USUAL: Choice = {
  hands: [0.25, 0.5, 0.8, 1.2].flatMap((dive) => [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1].map((yaw) => ({ dive, yaw }))),
  elbows: [LOW, -0.55, 0, HIGH],
};
// Comment le corps aide une main : le dos se penche un peu plus ou le buste se tourne, et elle bascule.
const HELPS = [{}, { bow: 12 }, { twist: 0.3 }, { twist: -0.3 }].flatMap((back) => [0, 0.4, -0.4].map((roll) => ({ ...back, roll })));
/** Les mêmes, que le corps aide, le coude réglé plus finement. */
const HELPED: Choice = {
  hands: [0.25, 0.5, 0.8, 1.1].flatMap((dive) =>
    [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05].flatMap((yaw) => HELPS.map((help) => ({ dive, yaw, ...help }))),
  ),
  elbows: [LOW, -0.8, -0.55, -0.3, 0, 0.2, HIGH, 0.55],
};

// Ce que coûte une tenue. Jusqu'à vingt-cinq degrés, un poignet est à son aise, et le coude le plus bas l'emporte ;
// au-delà, chaque degré coûte plus que le précédent : à trente-cinq, autant que de lever le coude de vingt degrés, à
// quarante-cinq, autant que de le lever tout en haut. Traverser quelque chose de sept millimètres coûte autant qu'un
// poignet cassé à près de soixante ; une boucle du poignet de trois centimètres, autant que de lever le coude d'un cran et demi.
const EASE = MathUtils.degToRad(25);
const COST = { bent: 3, strain: 0.15, elbow: 0.25, dive: 0.15, yaw: 0.1, roll: 0.1, bow: 0.008, twist: 0.25, turning: 0.1, loop: 10, touching: 150 };
/**
 * L'angle à partir duquel on cherche encore mieux, le corps aidant s'il le faut, en radians : la plupart des gestes de tous
 * les jours n'en demandent pas plus.
 */
const FIRM = MathUtils.degToRad(42);
/** La boucle du poignet à partir de laquelle on cherche encore mieux, en mètres : plus courte, elle ne se remarque pas. */
const SHORT = 0.02;
/** Ce qu'une main traverse en tout, en mètres, avant que le corps ne l'aide : la frôler de moins ne vaut pas un détour. */
const LOOSE = 0.02;
/** De combien le corps redresse au moins un poignet cassé, en radians : pour moins, la main garde sa prise ordinaire. */
const GAIN = MathUtils.degToRad(8);
// Ce qu'on tient pour rien, en mètres : bien moins que l'air que laisse la main autour d'elle.
const CLEAR = 0.0005;

// La main tourne d'abord pendant que la pièce est en l'air ; sinon dès qu'elle la soulève, ou jusqu'à la poser.
const TURNINGS: readonly Turning[] = [[0.25, 0.75], [0.04, 0.5], [0.5, 0.96]];
/** Combien de prises se gardent à chaque bout : assez pour en trouver deux qui se ressemblent. */
const KEPT = 4;
// Après tant de tours, ou tant d'essais, on garde la moins mauvaise : une pièce portée tout contre un roi n'en laisse
// parfois passer aucune, et le jeu attend pendant qu'on cherche. Au-delà de `enough`, plus rien ne se commence ; à `most`,
// tout s'arrête.
const ROUNDS = 3;
const TRIES = { enough: 600, most: 1200 };
/** Plus près d'un bout, en part du trajet, la main n'a pas le choix : ses doigts s'ouvrent contre la pièce voisine. */
const END = 0.09;

/** De combien la main est passée de la première prise à la seconde, à cette part du trajet, de 0 à 1. */
export function turnedBy({ take, put, turning }: Hold, share: number): number {
  return take === put ? 0 : MathUtils.smoothstep(share, ...turning);
}

/** La même prise du départ à l'arrivée. */
export function steady(grasp: Grasp): Hold {
  return { take: grasp, put: grasp, turning: [0, 1] };
}

/** Une tenue essayée d'un bout à l'autre : ce qu'elle y donne, ce qu'elle coûte, et si rien ne la gêne en chemin. */
interface Weighed extends Felt {
  hold: Hold;
  loop: number;
  score: number;
  free: boolean;
}

/** Une main à essayer : son rang, et ce qu'elle coûte, le poignet droit et le coude au plus bas. */
interface Waiting {
  hand: Hand;
  /** Son nom, que le corps l'aide ou non : ce que ses doigts touchent n'en dépend pas. */
  kind: string;
  rank: number;
  cost: number;
}

/** Une prise à un bout du trajet : ce qu'elle y donne, et ce qu'elle coûte en tout. */
interface Ranked extends Felt {
  grasp: Grasp;
  kind: string;
  rank: number;
  cost: number;
}

/** Les prises d'un bout du trajet, prêtes de la moins à la plus coûteuse, et combien de mains y ont été regardées. */
interface Ranking {
  /** Où se regarde l'angle du poignet : le bout, et là où la main commence à tourner. */
  looked: readonly Place[];
  seen: number;
  ready: Ranked[];
}

function bending(strain: number): number {
  return COST.bent * Math.max(0, strain - EASE) ** 2;
}

/** Ce que coûte une main, en plus de son poignet et de son coude. */
function pose({ dive, yaw, roll = 0, bow = 0, twist = 0 }: Hand): number {
  return (
    COST.dive * Math.abs(dive - PLAIN.dive) +
    COST.yaw * Math.abs(yaw) +
    COST.roll * Math.abs(roll) +
    COST.bow * bow +
    COST.twist * Math.abs(twist)
  );
}

/** De combien deux prises diffèrent, en radians. */
function apart(one: Grasp, other: Grasp): number {
  const by = (of: (grasp: Grasp) => number | undefined) => Math.abs((of(one) ?? 0) - (of(other) ?? 0));
  return by(({ dive }) => dive) + by(({ yaw }) => yaw) + by(({ elbow }) => elbow) + by(({ roll }) => roll) + by(({ twist }) => twist) + 0.03 * by(({ bow }) => bow);
}

/**
 * Comment tenir une pièce de bout en bout de son trajet : le poignet le plus droit et le coude le plus bas qui ne
 * traversent rien, ou presque. Si une prise ordinaire casse le poignet, ou frôle trop ses voisines, le corps l'aide.
 * `last` dit ce qu'une tenue traverse encore, une fois qu'elle passe partout ; `loopOf`, de combien le poignet y allonge le
 * chemin de la pièce, en mètres : une main qui tourne sur quelques centimètres fait une boucle.
 */
export function* seekHold(
  places: readonly Place[],
  last?: (hold: Hold) => Search<number>,
  loopOf: (hold: Hold) => number = () => 0,
): Search<Hold> {
  const usual = yield* new HoldSearch(places, last, loopOf, USUAL).run();
  if (!usual) return steady(PLAIN);
  const bent = usual.strain >= FIRM;
  if (!bent && usual.sum <= LOOSE) return usual.hold;
  const helped = (yield* new HoldSearch(places, last, loopOf, HELPED, usual).run()) ?? usual;
  return bent && usual.strain - helped.strain < GAIN ? usual.hold : helped.hold;
}

/** Ce qu'une recherche a appris jusqu'ici, et la meilleure tenue : `best`, celle qu'il faut battre pour commencer. */
class HoldSearch {
  /** Où une tenue a traversé quelque chose, entre les deux bouts. */
  private readonly blocked = new Set<Place>();
  private tries = 0;
  /** Les mains, de la moins à la plus coûteuse. */
  private readonly hands: readonly Waiting[];
  /** L'angle du poignet à chaque endroit déjà regardé, pour chaque main et chaque coude. */
  private readonly strains = new Map<Place, Map<number, number[]>>();
  /** Ce qu'a donné chaque prise à chaque endroit déjà essayé, et si tout y a été compté. */
  private readonly felt = new Map<Place, Map<number, Felt & { whole: boolean }>>();
  /** Ce que chaque main traverse au moins à chaque endroit, où que soient le coude et le dos. */
  private readonly grazed = new Map<Place, Map<string, number>>();

  constructor(
    private readonly places: readonly Place[],
    private readonly last: ((hold: Hold) => Search<number>) | undefined,
    private readonly loopOf: (hold: Hold) => number,
    private readonly choice: Choice,
    private best?: Weighed,
  ) {
    const { hands, elbows } = choice;
    this.hands = hands
      .map((hand, index) => ({ hand, kind: [hand.dive, hand.yaw, hand.roll ?? 0].join(), rank: index * elbows.length, cost: pose(hand) }))
      .sort((one, other) => one.cost - other.cost);
  }

  /** Cherche la meilleure tenue, jusqu'à ce qu'elle suffise. */
  *run(): Search<Weighed | undefined> {
    for (let round = 0; round < ROUNDS; round += 1) {
      // Au tour suivant, chaque prise passe aussi là où les tenues d'avant ont buté, et la main tourne d'abord comme dans
      // la moins mauvaise.
      const blocked = [...this.blocked];
      const likely = this.best?.hold.turning;
      for (const turning of [...TURNINGS].sort((one, other) => Number(other === likely) - Number(one === likely))) {
        yield* this.pairUp(turning, blocked);
        if (this.settles(FIRM, SHORT)) return this.best;
      }
      if (this.settles()) break;
    }
    return this.best;
  }

  /**
   * Vrai s'il n'y a plus à chercher : la meilleure ne traverse rien en chemin, et casse le poignet et lui fait faire une
   * boucle de moins que cela, ou on a assez essayé. Aux deux bouts, aucune autre ne ferait mieux.
   */
  private settles(strain = Infinity, loop = Infinity): boolean {
    if (this.tries > TRIES.enough) return true;
    return this.best !== undefined && this.best.free && this.best.strain < strain && this.best.loop < loop;
  }

  /**
   * Essaie les meilleures prises d'un bout avec les meilleures de l'autre, la main tournant entre ces deux parts ;
   * `blocked`, les endroits où la prise la plus proche doit passer aussi.
   */
  private *pairUp(turning: Turning, blocked: readonly Place[]): Search<void> {
    const main = this.places.filter((place) => place.main);
    const turned = ({ share }: Place) => MathUtils.smoothstep(share, ...turning);
    const start = main.filter((place) => turned(place) === 0);
    const end = main.filter((place) => turned(place) === 1).reverse();
    // Pour saisir une pièce, un coude plus haut que d'ordinaire se verrait plus qu'un poignet plié.
    const takes = yield* this.keep(start, blocked.filter((place) => turned(place) < 0.5), HIGH);
    const puts = yield* this.keep(end, blocked.filter((place) => turned(place) >= 0.5));
    // Ce qui arrête une tenue se voit d'abord aux endroits principaux, et dans l'ordre.
    const rest = [
      ...main.filter((place) => !start.includes(place) && !end.includes(place)),
      ...this.places.filter((place) => !place.main),
    ];
    const pairs: (Felt & { hold: Hold; loop: number; cost: number })[] = [];
    for (const take of takes) {
      yield;
      for (const put of puts) {
        const hold = { take: take.grasp, put: put.grasp, turning };
        const loop = this.loopOf(hold);
        const cost = take.cost + put.cost + COST.turning * apart(take.grasp, put.grasp) + COST.loop * loop;
        pairs.push({ hold, loop, sum: take.sum + put.sum, strain: Math.max(take.strain, put.strain), cost });
      }
    }
    pairs.sort((one, other) => one.cost - other.cost);
    for (const { hold, loop, sum, strain, cost } of pairs) {
      if (cost >= this.most || this.spent) break;
      yield* this.weigh(hold, loop, { sum, strain }, cost, rest);
    }
  }

  /** Vrai s'il faut s'arrêter tout de suite. */
  private get spent(): boolean {
    return this.tries >= TRIES.most;
  }

  /** Ce qu'une tenue doit coûter de moins pour l'emporter. */
  private get most(): number {
    return this.best?.score ?? Infinity;
  }

  /** Essaie cette tenue entre les deux bouts, déjà regardés, et la garde si elle vaut mieux que la meilleure. */
  private *weigh(hold: Hold, loop: number, ends: Felt, cost: number, places: readonly Place[]): Search<void> {
    const { most } = this;
    let [sum, strain] = [0, 0];
    let free = true;
    const score = () => cost + COST.touching * sum + bending(strain);
    for (const place of places) {
      yield;
      this.tries += 1;
      const felt = place.attempt(hold, (most - score()) / COST.touching);
      sum += felt.sum;
      if (felt.sum > CLEAR && place.share > END && place.share < 1 - END) {
        free = false;
        this.blocked.add(place);
      }
      strain = Math.max(strain, felt.strain);
      if (score() >= most) return;
    }
    if (this.last) {
      const left = yield* this.last(hold);
      sum += left;
      free &&= left < CLEAR;
    }
    if (score() >= most) return;
    this.best = { hold, loop, sum: ends.sum + sum, strain: Math.max(ends.strain, strain), score: score(), free };
  }

  /**
   * Les meilleures prises à ce bout du trajet, le bout d'abord, et là où elles doivent passer aussi ; aucune n'a le coude
   * plus haut que `highest`.
   */
  private *keep(places: readonly Place[], blocked: readonly Place[], highest = Infinity): Search<Ranked[]> {
    const best: Ranked[] = [];
    const ranking: Ranking = { looked: [...new Set([places[0], places.at(-1)])].filter((place) => place !== undefined), seen: 0, ready: [] };
    // Une prise qui ne passe pas bute souvent au même endroit que la précédente : il se regarde d'abord.
    const order = [...places, ...blocked];
    for (;;) {
      const most = best[KEPT - 1]?.cost ?? Infinity;
      const next = yield* this.next(ranking, most);
      if (!next || next.cost >= most || this.spent) return best;
      const { grasp, kind, rank, strain: known, cost: easy } = next;
      if (grasp.elbow > highest) continue;
      // La même main, le coude plus haut ou le corps autrement, ne ferait que prendre la place d'une autre.
      if (best.some((one) => one.sum < CLEAR && one.kind === kind)) continue;
      // Ses doigts butent déjà, où que soient le coude et le dos : l'essayer n'apprendrait rien.
      const least = order.reduce((sum, place) => sum + (this.grazed.get(place)?.get(kind) ?? 0), 0);
      if (easy + COST.touching * least >= most) continue;
      let [sum, strain] = [0, known];
      const cost = () => easy + COST.touching * sum + bending(strain) - bending(known);
      for (const [index, place] of order.entries()) {
        const felt = yield* this.feel(place, next, (most - cost()) / COST.touching);
        sum += felt.sum;
        strain = Math.max(strain, felt.strain);
        if (cost() < most) continue;
        order.unshift(...order.splice(index, 1));
        break;
      }
      if (cost() >= most) continue;
      best.push({ grasp, kind, rank, sum, strain, cost: cost() });
      best.sort((one, other) => one.cost - other.cost);
      best.length = Math.min(best.length, KEPT);
    }
  }

  /** Ce que donne cette prise à cet endroit ; un essai déjà fait n'est pas refait s'il en dit assez. */
  private *feel(place: Place, { grasp, kind, rank }: Ranked, enough: number): Search<Felt> {
    const felt = this.felt.get(place) ?? new Map<number, Felt & { whole: boolean }>();
    this.felt.set(place, felt);
    const before = felt.get(rank);
    if (before && (before.whole || before.sum > enough)) return before;
    yield;
    this.tries += 1;
    const { sum, strain, hand = 0 } = place.attempt(steady(grasp), enough);
    const grazed = this.grazed.get(place) ?? new Map<string, number>();
    this.grazed.set(place, grazed.set(kind, Math.max(hand, grazed.get(kind) ?? 0)));
    const now = { sum, strain, whole: sum <= enough };
    felt.set(rank, now);
    return now;
  }

  /**
   * La prise suivante à ce bout, de la moins à la plus coûteuse pour le bras, au bout de cette part du trajet et à l'autre.
   * Une main ne se regarde que si, le poignet droit, elle coûterait moins que la prochaine, et que `most`.
   */
  private *next(ranking: Ranking, most: number): Search<Ranked | undefined> {
    const { looked, ready } = ranking;
    const { elbows } = this.choice;
    for (;;) {
      const waiting = this.hands[ranking.seen];
      const [first] = ready;
      if (!waiting || waiting.cost >= most || (first && first.cost < waiting.cost)) return ready.shift();
      ranking.seen += 1;
      const { hand, kind, rank, cost } = waiting;
      const strains = elbows.map(() => 0);
      for (const place of looked) {
        for (const [column, strain] of (yield* this.strainsAt(place, hand, rank)).entries()) strains[column] = Math.max(strains[column] ?? 0, strain);
      }
      elbows.forEach((elbow, column) => {
        const strain = strains[column] ?? 0;
        ready.push({ grasp: { ...hand, elbow }, kind, rank: rank + column, sum: 0, strain, cost: cost + COST.elbow * (elbow - LOW) + COST.strain * strain + bending(strain) });
      });
      ready.sort((one, other) => one.cost - other.cost || one.rank - other.rank);
    }
  }

  /** L'angle du poignet de cette main à cet endroit, pour chaque hauteur du coude. */
  private *strainsAt(place: Place, hand: Hand, rank: number): Search<readonly number[]> {
    const known = this.strains.get(place) ?? new Map<number, number[]>();
    this.strains.set(place, known);
    const before = known.get(rank);
    if (before) return before;
    yield;
    const strains = place.strains({ ...hand, elbow: 0 }, this.choice.elbows);
    known.set(rank, strains);
    return strains;
  }
}
