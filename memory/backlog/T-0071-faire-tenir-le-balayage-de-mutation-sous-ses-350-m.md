<!-- socle: couche=backlog zone=publique -->
# T-0071 — Faire tenir le balayage de mutation sous ses 350 minutes

> statut : en cours · origine : J-2027-01-01-A · besoin : B-0030 · lu : backlog@df8313f9

Le balayage lancé à la main le 31 décembre (exécution 53000971835) démarre, puis la CI le coupe à 350 minutes, sans résultat. Stryker l'avait annoncé : 1 809 mutants sur 5 213 sont « statiques », lus au chargement d'un module ; chacun relance tous les essais, et ils prennent 71 % du temps. Cinq fichiers d'essais qui jouent des parties entières pèsent 168 des 228 secondes de la suite.

Le réglage se fait dans `stryker.config.json` et `stryker.vitest.config.ts` ; aucun essai de la suite ordinaire ne change. Avant mardi 5 janvier, 3 h 23 : sinon le créneau planifié échoue de la même façon, et ouvre une issue.

Mesuré le 1er janvier (J-2027-01-01-C, J-2027-01-01-D), et qui corrige J-2027-01-01-B. Exclure les trois fichiers de parties entières ne sert à rien : ils se sautent déjà sous Stryker. `"ignoreStatic": true` n'écarte que 373 mutants ; il en reste 4 840. Les essais longs passent en dernier (`stryker.vitest.config.ts`). Avec les deux, 5,9 secondes par mutant sur 168 tirés au hasard : huit heures sur la machine de l'agent, et la CI est une fois et demie plus lente.

Reste à gagner un facteur trois. Ce qui coûte : `src/scene/seated-play.test.ts` (61 % du temps) et `src/ui/page.test.ts` (23 %), qui couvrent presque tout le code ; un mutant qui survit les joue en entier, un mutant qui dépasse son délai attend une fois et demie leur durée. Piste : ne les lancer que pour les mutants de leur propre module, par le trieur d'essais de `stryker.vitest.config.ts`, qui peut lire le fichier abîmé ; le dire alors dans ADR-0035, encore proposée, et mesurer sur un échantillon avant de lancer la CI. Puis : `gh api -X POST repos/theodubus/3D-chess/actions/workflows/socle-mutation.yml/dispatches -f ref=<branche>`.

## Fait quand

- [ ] un balayage entier va au bout dans la CI, sous ses 350 minutes
- [ ] ce qu'il ne mesure plus est dit dans une décision
