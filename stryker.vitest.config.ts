import { defineConfig, mergeConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
import base from './vite.config.ts';

// Les essais qui prennent à eux seuls presque tout le temps du balayage, du plus court au plus long.
const LONG = ['scene/carry', 'scene/pieces', 'scene/body', 'ui/page', 'scene/seated-play'];

/**
 * Lance les essais longs en dernier. Un mutant s'arrête au premier essai qui le remarque, et vitest commence
 * d'ordinaire par les plus longs : il passerait par eux avant le petit essai de son propre module.
 */
class ShortFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    const rank = ({ moduleId }: TestSpecification) => LONG.findIndex((name) => moduleId.endsWith(`/src/${name}.test.ts`));
    return (await super.sort(files)).sort((a, b) => rank(a) - rank(b));
  }
}

// Le balayage de mutation instrumente chaque ligne : les longs essais des deux joueurs y prennent plusieurs fois leur
// temps ordinaire, et dépasseraient le délai de vitest sans que rien soit cassé.
export default mergeConfig(
  base,
  defineConfig({ test: { testTimeout: 120_000, hookTimeout: 120_000, sequence: { sequencer: ShortFirst } } }),
);
