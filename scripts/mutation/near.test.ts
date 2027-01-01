import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WIDE, mutantsIn, nearCoverage } from './near.ts';

const WIDE_TEST = 'src/scene/seated-play.test.ts#SeatedPlay joue un coup';
const OWN_TEST = 'src/scene/arm.test.ts#un bras atteint sa cible';

describe('nearCoverage', () => {
  it('retire aux essais larges ce qu’un autre essai traverse, et leur laisse ce qu’ils sont seuls à traverser', () => {
    const owners = new Map([['1', 'src/scene/arm.ts'], ['2', 'src/scene/seat.ts']]);
    const coverage = { [WIDE_TEST]: { '1': 900, '2': 30 }, [OWN_TEST]: { '1': 4 } };
    expect(nearCoverage(coverage, owners)).toEqual({ [WIDE_TEST]: { '2': 30 }, [OWN_TEST]: { '1': 4 } });
  });

  it('leur laisse aussi tout leur propre module, même quand un autre essai le traverse', () => {
    const owners = new Map([['3', 'src/scene/seated-play.ts']]);
    const coverage = { [WIDE_TEST]: { '3': 12 }, [OWN_TEST]: { '3': 1 } };
    expect(nearCoverage(coverage, owners)).toEqual(coverage);
  });

  it('laisse à chaque essai large ce que seuls des essais larges traversent', () => {
    const [page, play] = WIDE.map((file) => `${file}#un essai`) as [string, string];
    const coverage = { [page]: { '4': 1 }, [play]: { '4': 2 } };
    expect(nearCoverage(coverage, new Map([['4', 'src/scene/seat.ts']]))).toEqual(coverage);
  });

  it('ne touche à aucun essai étroit, même long, ni à un mutant dont le module est inconnu', () => {
    const coverage = { [OWN_TEST]: { '5': 1 }, 'src/scene/pieces.test.ts#une pièce': { '5': 70 }, [WIDE_TEST]: { '6': 1 } };
    expect(nearCoverage(coverage, new Map())).toEqual(coverage);
  });
});

describe('WIDE', () => {
  it('nomme des fichiers d’essais qui existent, sans quoi rien ne serait trié', () => {
    for (const file of WIDE) expect(existsSync(new URL(`../../${file}`, import.meta.url)), file).toBe(true);
  });
});

describe('mutantsIn', () => {
  it('lit chaque mutant une fois dans le code que Stryker a préparé', () => {
    const code = 'if (stryMutAct_9fa48("12") ? false : stryMutAct_9fa48("7") ? true : (stryCov_9fa48("7", "12"), a < b)) stryMutAct_9fa48("7");';
    expect(mutantsIn(code)).toEqual(['12', '7']);
    expect(mutantsIn('const a = 1;')).toEqual([]);
  });
});
