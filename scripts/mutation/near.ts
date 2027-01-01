/** Par essai, les mutants qu'il traverse et combien de fois : ce que Stryker relève avant de juger. */
export type Coverage = Record<string, Record<string, number>>;

/**
 * Les essais qui prennent à eux seuls presque tout le temps du balayage de mutation, et qui traversent presque tout le
 * code : des coups entiers joués par les deux joueurs, et la page entière.
 */
export const WIDE = ['src/ui/page.test.ts', 'src/scene/seated-play.test.ts'];

/**
 * La couverture, sans ce que les essais larges n'ont pas à juger : un mutant qu'un autre essai traverse se juge par
 * celui-là. Un mutant qu'eux seuls traversent leur reste, comme ceux du module dont ils sont les essais.
 * @param owners le module de chaque mutant
 */
export function nearCoverage(coverage: Coverage, owners: ReadonlyMap<string, string>): Coverage {
  const isWide = (test: string) => WIDE.some((file) => test.startsWith(`${file}#`));
  const near = new Set(
    Object.entries(coverage).flatMap(([test, mutants]) => (isWide(test) ? [] : Object.keys(mutants))),
  );
  return Object.fromEntries(
    Object.entries(coverage).map(([test, mutants]) => {
      if (!isWide(test)) return [test, mutants];
      const own = (mutant: string) => test.startsWith(`${(owners.get(mutant) ?? '').replace(/\.ts$/, '')}.test.ts#`);
      return [test, Object.fromEntries(Object.entries(mutants).filter(([mutant]) => own(mutant) || !near.has(mutant)))];
    }),
  );
}

/** Les mutants qu'un fichier préparé par Stryker porte : il les numérote dans le code même. */
export function mutantsIn(instrumented: string): string[] {
  return [...new Set([...instrumented.matchAll(/stryMutAct_\w+\("(\d+)"\)/g)].map(([, id]) => id ?? ''))];
}
