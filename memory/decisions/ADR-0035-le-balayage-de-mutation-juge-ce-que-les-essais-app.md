<!-- socle: couche=decisions zone=publique -->
# ADR-0035 — Le balayage de mutation juge ce que les essais appellent, pas ce qui ne se lit qu'au chargement

> statut : acceptée · date : 2027-01-01 · lu : decisions@81912911

## Contexte

T-0071@c4086f4a : lancé à la main le 31 décembre, le balayage de mutation se fait couper par la CI à 350 minutes, sans résultat (exécution 53000971835). Un mutant est une ligne abîmée exprès, que les essais doivent remarquer. Stryker appelle « statique » celui dont la ligne se lit au chargement d'un module : comme il ne sait pas quels essais en dépendent, il les relance tous. Ces 1 809 mutants, sur 5 213, prenaient 71 % du temps.

## Décision

Proposée tant que la durée n'est pas mesurée : ces deux réglages ne suffiront peut-être pas.

**Les essais longs passent en dernier** (`stryker.vitest.config.ts`). Un mutant s'arrête au premier essai qui le remarque, et vitest commence d'ordinaire par les fichiers les plus longs. Sous Stryker, `seated-play.test.ts` et `page.test.ts` portent 84 % du temps. L'ordre ne retire ni essai ni mutant.

**`"ignoreStatic": true`** dans `stryker.config.json`. Compté sur le plan de Stryker, le 1er janvier, au code du commit:4a2bfb3 :

- **373 mutants ne se jugent plus (7 %)** : ceux qu'aucun essai n'appelle, parce que leur ligne ne se lit qu'au chargement. Ce sont pour l'essentiel les constantes écrites en tête des modules : `arm.ts` 64, `trip.ts` 58, `seat.ts` 46, `hold.ts` 45, `clock.ts` 43, `pgn-text.ts` 24, `examples.ts` 16, en entier, et 77 dans vingt autres.
- **1 436 mutants se jugent encore, mais d'un peu moins près** : leur ligne se lit au chargement et pendant un essai. Seuls les essais qui l'appellent les jugent, et l'effet qu'ils auraient eu au chargement ne se voit plus.
- **Les 3 404 autres ne changent pas.**

Écarté : sortir du balayage les trois fichiers qui jouent des parties entières, comme le proposait T-0071@c4086f4a. Ils se sautent déjà d'eux-mêmes sous Stryker (`STRYKER_MUTATOR_WORKER`), avec `src/scene/seated-corners.test.ts` : l'exclusion n'aurait rien changé. Ce que ces quatre fichiers vérifient n'a donc jamais été compté dans un plafond. Écarté aussi : couper le balayage en morceaux, car son fichier de CI appartient au socle.

## Conséquences

Le balayage ne dit plus si un essai remarquerait une de ces constantes changée par erreur. Les essais ordinaires, eux, n'ont pas changé, et tournent tous à chaque push. Les plafonds mesurés le 29 décembre comptaient ces 373 mutants : ils peuvent baisser, et `src/game/examples.ts`, qui n'est fait que d'eux, aura toujours zéro survivant, sans que cela prouve rien. Un mutant à cheval peut au contraire survivre sans qu'aucun essai ait faibli.

Pour revenir en arrière : retirer les deux réglages.
