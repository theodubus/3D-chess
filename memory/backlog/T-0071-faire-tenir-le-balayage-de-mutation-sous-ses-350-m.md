<!-- socle: couche=backlog zone=publique -->
# T-0071 — Faire tenir le balayage de mutation sous ses 350 minutes

> statut : en cours · origine : J-2027-01-01-A · besoin : B-0030 · lu : backlog@df8313f9

Le balayage lancé à la main le 31 décembre (exécution 53000971835) démarre, puis la CI le coupe à 350 minutes, sans résultat. Stryker l'avait annoncé : 1 809 mutants sur 5 213 sont « statiques », lus au chargement d'un module ; chacun relance tous les essais, et ils prennent 71 % du temps. Cinq fichiers d'essais qui jouent des parties entières pèsent 168 des 228 secondes de la suite.

Le réglage se fait dans `stryker.config.json` et `stryker.vitest.config.ts` ; aucun essai de la suite ordinaire ne change. Avant mardi 5 janvier, 3 h 23 : sinon le créneau planifié échoue de la même façon, et ouvre une issue.

Essayé sur un échantillon (J-2027-01-01-B), et qui tiendrait : `"ignoreStatic": true` dans `stryker.config.json`, et dans `stryker.vitest.config.ts` `exclude: [...configDefaults.exclude, …]` avec `src/scene/seated-live.test.ts`, `src/scene/seated-games.test.ts` et `src/scene/seated-more-games.test.ts`. Le lancer alors à la main sur la branche : `gh api -X POST repos/theodubus/3D-chess/actions/workflows/socle-mutation.yml/dispatches -f ref=<branche>`. Les plafonds d'avant le 30 décembre comptaient les mutants statiques : ils peuvent baisser.

## Fait quand

- [ ] un balayage entier va au bout dans la CI, sous ses 350 minutes
- [ ] ce qu'il ne mesure plus est dit dans une décision
