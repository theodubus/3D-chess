/**
 * Une recherche qui rend la main après chaque essai : la page l'étale sur plusieurs images, au lieu d'en
 * arrêter une. D'une traite ou par petits bouts, elle trouve la même chose.
 */
export type Search<Found> = Generator<undefined, Found, undefined>;

/** Mène une recherche jusqu'au bout, d'une traite. */
export function finish<Found>(search: Search<Found>): Found {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}

/** Des recherches à mener l'une après l'autre : chacune part de ce que la précédente a trouvé. */
export class Searches {
  private readonly waiting: Search<void>[] = [];

  /** Vrai tant qu'il reste quelque chose à chercher. */
  get pending(): boolean {
    return this.waiting.length > 0;
  }

  add(search: Search<void>): void {
    this.waiting.push(search);
  }

  /** Avance d'au moins un essai, puis jusqu'à ce que `late` le dise ; vrai s'il ne reste rien à chercher. */
  advance(late: () => boolean = () => false): boolean {
    for (let [first] = this.waiting; first; [first] = this.waiting) {
      if (first.next().done) this.waiting.shift();
      if (late()) break;
    }
    return !this.pending;
  }
}
