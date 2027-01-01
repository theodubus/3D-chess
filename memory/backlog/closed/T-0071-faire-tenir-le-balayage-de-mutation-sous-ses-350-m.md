<!-- socle: couche=backlog zone=publique -->
# T-0071 — Faire tenir le balayage de mutation sous ses 350 minutes

> statut : fait · origine : J-2027-01-01-A · besoin : B-0030 · lu : backlog@df8313f9 · ref : ce commit

Le balayage lancé à la main le 31 décembre (exécution 53000971835) démarre, puis la CI le coupe à 350 minutes, sans résultat. Stryker l'avait annoncé : 1 809 mutants sur 5 213 sont « statiques », lus au chargement d'un module ; chacun relance tous les essais, et ils prennent 71 % du temps. Cinq fichiers d'essais qui jouent des parties entières pèsent 168 des 228 secondes de la suite.

Le réglage se fait dans `stryker.config.json` et `stryker.vitest.config.ts` ; aucun essai de la suite ordinaire ne change. Avant mardi 5 janvier, 3 h 23 : sinon le créneau planifié échoue de la même façon, et ouvre une issue.

Mesuré le 1er janvier (J-2027-01-01-C, J-2027-01-01-D), et qui corrige J-2027-01-01-B. Exclure les trois fichiers de parties entières ne sert à rien : ils se sautent déjà sous Stryker. `"ignoreStatic": true` n'écarte que 373 mutants ; il en reste 4 840. Les essais longs passent en dernier (`stryker.vitest.config.ts`). Avec les deux, 5,9 secondes par mutant sur 168 tirés au hasard : huit heures sur la machine de l'agent, et la CI est une fois et demie plus lente.

Le 1er janvier, `src/scene/seated-play.test.ts` et `src/ui/page.test.ts` ne jugent plus que ce qu'aucun autre essai ne traverse (ADR-0036, J-2027-01-01-F) : le temps d'essais prévu passe de 139 à 40 heures. Sur les 123 premiers de 240 mutants tirés au hasard, d'autres calculs tournant à côté : au plus 4 secondes par mutant, contre 5,9 sur une machine libre avant.

Le 1er janvier, l'exécution 53158197135 va au bout en 4 h 09. Dix modules y passent leur plafond, et `src/scene/settings.ts` n'a plus de résultat : la liste est en J-2027-01-01-O.

Le 1er janvier, chacun a l'essai qui lui manquait, et les plafonds mesurés sont recopiés (J-2027-01-01-R). `src/scene/settings.ts` n'a rien à muter : D-0030 demande d'en retirer le plafond.

## Fait quand

- [x] un balayage entier va au bout dans la CI, sous ses 350 minutes
- [x] ce qu'il ne mesure plus est dit dans une décision
