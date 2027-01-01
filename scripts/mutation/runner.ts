import { globSync, readFileSync } from 'node:fs';
import { strykerPlugins as vitestPlugins } from '@stryker-mutator/vitest-runner';
import { mutantsIn, nearCoverage } from './near.ts';

// Le lanceur vitest de Stryker, à une chose près : ce qu'il dit que chaque essai traverse. Stryker en tire les essais
// à lancer pour chaque mutant, et le délai qu'il lui laisse : les deux raccourcissent ensemble.
const [vitest] = vitestPlugins;
if (!vitest) throw new Error('le lanceur vitest de Stryker est introuvable');
const { factory } = vitest;

function createRunner(injector: NonNullable<Parameters<typeof factory>[0]>): ReturnType<typeof factory> {
  const runner = factory(injector);
  const dryRun = runner.dryRun.bind(runner);
  runner.dryRun = async (options) => {
    const result = await dryRun(options);
    if (!('mutantCoverage' in result) || !result.mutantCoverage) return result;
    // Stryker travaille dans une copie du projet, dont il a préparé les modules.
    const owners = new Map(
      globSync('src/**/*.ts').flatMap((file) =>
        mutantsIn(readFileSync(file, 'utf8')).map((id) => [id, file.replaceAll('\\', '/')] as const),
      ),
    );
    const { perTest } = result.mutantCoverage;
    return { ...result, mutantCoverage: { ...result.mutantCoverage, perTest: nearCoverage(perTest, owners) } };
  };
  return runner;
}
// Ce que Stryker lui passe : la même chose qu'au lanceur d'origine.
createRunner.inject = ['$injector'];

export const strykerPlugins = [{ ...vitest, name: 'vitest-near', factory: createRunner }];
