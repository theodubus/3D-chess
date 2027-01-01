<!-- socle: couche=decisions zone=publique -->
# ADR-0036 — Un essai large ne juge, au balayage de mutation, que ce qu'aucun autre ne traverse

> statut : acceptée · date : 2027-01-01 · lu : decisions@8e6579cf

## Contexte

Les deux réglages d'ADR-0035@a607d981 ne suffisent pas : huit heures sur la machine de l'agent, et la CI, plus lente, coupe à 350 minutes (J-2027-01-01-D@d5fdefeb). Un mutant qui survit joue tous les essais qui traversent sa ligne, et un mutant qui tourne sans fin attend une fois et demie leur durée. Mesuré sur l'essai de départ, le 1er janvier : mutant par mutant, Stryker prévoit 139 heures d'essais, dont 98 pour `src/scene/seated-play.test.ts` et `src/ui/page.test.ts`, qui traversent presque tout le code.

## Décision

**Un essai large ne juge que ce qu'aucun autre ne traverse** (`scripts/mutation/near.ts`). Le lanceur `scripts/mutation/runner.ts` est celui de Stryker pour vitest, à une chose près : il retire de ce que traversent ces deux fichiers les mutants qu'un autre essai traverse aussi. Stryker en tire les essais à lancer et le délai de chaque mutant ; les deux raccourcissent ensemble, et il reste 40 heures prévues.

Un mutant qu'eux seuls traversent leur reste, comme tout `src/scene/seated-play.ts` et tout `src/ui/page.ts` : 354 des 365 mutants de `src/scene/seat.ts`, les 321 de `src/scene/seated-play.ts`, les 236 de `src/ui/page.ts`, un de `src/scene/body.ts`. Aucun mutant n'y perd son dernier essai.

Écarté : trier seulement les essais dans `stryker.vitest.config.ts`, car Stryker garderait les anciens délais. Écarté : borner aussi les essais de `carry`, `pieces` et `body` à leur module, qui n'aurait gagné que 9 heures de plus.

## Conséquences

Une ligne que seuls un coup entier ou la page entière auraient vue abîmée, alors qu'un essai plus petit la traverse sans rien remarquer, compte désormais comme survivante. C'est plus sévère, jamais plus indulgent. Un plafond de zéro mesuré le 29 décembre peut donc casser sans qu'aucun essai ait faibli : l'essai qui manque s'écrit alors dans le module, le plafond ne se relève pas.

Pour revenir en arrière : rendre `"testRunner": "vitest"` à `stryker.config.json`, et retirer sa ligne `plugins`.
