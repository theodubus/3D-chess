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

/** Ce que donne une tenue à un endroit : ce que la main traverse, en mètres, et l'angle du poignet, en radians. */
export interface Felt {
  sum: number;
  strain: number;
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

// Les prises à essayer : la main plonge et tourne, puis le coude se lève, du plus bas au plus haut.
const HANDS = [0.25, 0.5, 0.8, 1.2].flatMap((dive) => [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1].map((yaw) => ({ dive, yaw })));
const ELBOWS = [-1.05, -0.55, 0, 0.35] as const;
/** La plongée d'une main qui prend une pièce sans y penser. */
const RELAXED = 0.7;

// Ce que coûte une tenue. Jusqu'à vingt-cinq degrés, un poignet est à son aise, et le coude le plus bas l'emporte ;
// au-delà, chaque degré coûte plus que le précédent : à trente-cinq, autant que de lever le coude de vingt degrés, à
// quarante-cinq, autant que de le lever tout en haut. Traverser quelque chose de sept millimètres coûte autant qu'un
// poignet cassé à près de soixante ; une boucle du poignet de trois centimètres, autant que de lever le coude d'un cran et demi.
const EASE = MathUtils.degToRad(25);
const COST = { bent: 3, strain: 0.15, elbow: 0.25, dive: 0.15, yaw: 0.1, turning: 0.1, loop: 10, touching: 150 };
/** L'angle à partir duquel on cherche encore mieux, en radians : la plupart des gestes de tous les jours n'en demandent pas plus. */
const FIRM = MathUtils.degToRad(42);
/** La boucle du poignet à partir de laquelle on cherche encore mieux, en mètres : plus courte, elle ne se remarque pas. */
const SHORT = 0.02;
// Ce qu'on tient pour rien, en mètres : bien moins que l'air que laisse la main autour d'elle.
const CLEAR = 0.0005;

// La main tourne d'abord pendant que la pièce est en l'air ; sinon dès qu'elle la soulève, ou jusqu'à la poser.
const TURNINGS: readonly Turning[] = [[0.25, 0.75], [0.04, 0.5], [0.5, 0.96]];
/** Combien de prises se gardent à chaque bout : assez pour en trouver deux qui se ressemblent. */
const KEPT = 4;
// Après tant de tours, ou tant d'essais, on garde la moins mauvaise : une pièce portée tout contre un roi n'en laisse
// parfois passer aucune, et le jeu attend pendant qu'on cherche.
const ROUNDS = 3;
const TRIES = 800;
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

/** Une prise à un bout du trajet : ce qu'elle y donne, et ce qu'elle coûte en tout. */
interface Ranked extends Felt {
  grasp: Grasp;
  cost: number;
}

function bending(strain: number): number {
  return COST.bent * Math.max(0, strain - EASE) ** 2;
}

/** De combien deux prises diffèrent, en radians. */
function apart(one: Grasp, other: Grasp): number {
  return Math.abs(one.dive - other.dive) + Math.abs(one.yaw - other.yaw) + Math.abs(one.elbow - other.elbow);
}

/**
 * Comment tenir une pièce de bout en bout de son trajet : le poignet le plus droit et le coude le plus bas qui ne
 * traversent rien, ou presque. `last` dit ce qu'une tenue traverse encore, une fois qu'elle passe partout ; `loopOf`, de
 * combien le poignet y allonge le chemin de la pièce, en mètres : une main qui tourne sur quelques centimètres fait une boucle.
 */
export function* seekHold(
  places: readonly Place[],
  last?: (hold: Hold) => Search<number>,
  loopOf: (hold: Hold) => number = () => 0,
): Search<Hold> {
  const search = new HoldSearch(places, last, loopOf);
  for (let round = 0; round < ROUNDS; round += 1) {
    // Au tour suivant, chaque prise passe aussi là où les tenues d'avant ont buté, et la main tourne d'abord comme dans
    // la moins mauvaise.
    const blocked = [...search.blocked];
    const { turning: likely } = search.hold;
    for (const turning of [...TURNINGS].sort((one, other) => Number(other === likely) - Number(one === likely))) {
      yield* search.pairUp(turning, blocked);
      if (search.settles(FIRM, SHORT)) return search.hold;
    }
    if (search.settles()) break;
  }
  return search.hold;
}

/** Ce qu'une recherche a appris jusqu'ici, et la meilleure tenue. */
class HoldSearch {
  private best: (Felt & { hold: Hold; loop: number; score: number; free: boolean }) | undefined;
  /** Où une tenue a traversé quelque chose, entre les deux bouts. */
  readonly blocked = new Set<Place>();
  private tries = 0;
  /** L'angle du poignet à chaque endroit déjà regardé, pour chaque main et chaque coude. */
  private readonly strains = new Map<Place, number[][]>();

  constructor(
    private readonly places: readonly Place[],
    private readonly last: ((hold: Hold) => Search<number>) | undefined,
    private readonly loopOf: (hold: Hold) => number,
  ) {}

  get hold(): Hold {
    return this.best?.hold ?? steady({ dive: RELAXED, yaw: 0, elbow: ELBOWS[1] });
  }

  /**
   * Vrai s'il n'y a plus à chercher : la meilleure ne traverse rien en chemin, et casse le poignet et lui fait faire une
   * boucle de moins que cela, ou on a assez essayé. Aux deux bouts, aucune autre ne ferait mieux.
   */
  settles(strain = Infinity, loop = Infinity): boolean {
    if (this.tries > TRIES) return true;
    return this.best !== undefined && this.best.free && this.best.strain < strain && this.best.loop < loop;
  }

  /**
   * Essaie les meilleures prises d'un bout avec les meilleures de l'autre, la main tournant entre ces deux parts ;
   * `blocked`, les endroits où la prise la plus proche doit passer aussi.
   */
  *pairUp(turning: Turning, blocked: readonly Place[]): Search<void> {
    const main = this.places.filter((place) => place.main);
    const turned = ({ share }: Place) => MathUtils.smoothstep(share, ...turning);
    const start = main.filter((place) => turned(place) === 0);
    const end = main.filter((place) => turned(place) === 1).reverse();
    const takes = yield* this.keep(start, blocked.filter((place) => turned(place) < 0.5));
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
      if (cost >= this.most) break;
      yield* this.weigh(hold, loop, { sum, strain }, cost, rest);
    }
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

  /** Les meilleures prises à ce bout du trajet, le bout d'abord, et là où elles doivent passer aussi. */
  private *keep(places: readonly Place[], blocked: readonly Place[]): Search<Ranked[]> {
    const best: Ranked[] = [];
    for (const { grasp, strain: known, cost: easy } of yield* this.rank(places)) {
      const most = best[KEPT - 1]?.cost ?? Infinity;
      if (easy >= most) break;
      // La même main, le coude plus haut, ne ferait que prendre la place d'une autre.
      if (best.some((one) => one.sum < CLEAR && one.grasp.dive === grasp.dive && one.grasp.yaw === grasp.yaw)) continue;
      let [sum, strain] = [0, known];
      const cost = () => easy + COST.touching * sum + bending(strain) - bending(known);
      for (const place of [...places, ...blocked]) {
        yield;
        this.tries += 1;
        const felt = place.attempt(steady(grasp), (most - cost()) / COST.touching);
        sum += felt.sum;
        strain = Math.max(strain, felt.strain);
        if (cost() >= most) break;
      }
      if (cost() >= most) continue;
      best.push({ grasp, sum, strain, cost: cost() });
      best.sort((one, other) => one.cost - other.cost);
      best.length = Math.min(best.length, KEPT);
    }
    return best;
  }

  /** Toutes les prises, de la moins à la plus coûteuse pour le bras, au bout de cette part du trajet et à l'autre. */
  private *rank(places: readonly Place[]): Search<Ranked[]> {
    const looked = [places[0], places.at(-1)].filter((place) => place !== undefined);
    for (const place of looked) {
      if (this.strains.has(place)) continue;
      const found: number[][] = [];
      for (const hand of HANDS) {
        yield;
        found.push(place.strains({ ...hand, elbow: 0 }, ELBOWS));
      }
      this.strains.set(place, found);
    }
    const ranked = HANDS.flatMap((hand, row) =>
      ELBOWS.map((elbow, column): Ranked => {
        const strain = Math.max(...looked.map((place) => this.strains.get(place)?.[row]?.[column] ?? 0));
        const cost =
          bending(strain) +
          COST.strain * strain +
          COST.elbow * (elbow - ELBOWS[0]) +
          COST.dive * Math.abs(hand.dive - RELAXED) +
          COST.yaw * Math.abs(hand.yaw);
        return { grasp: { ...hand, elbow }, sum: 0, strain, cost };
      }),
    );
    return ranked.sort((one, other) => one.cost - other.cost);
  }
}
