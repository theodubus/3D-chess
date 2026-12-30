<!-- socle: couche=backlog zone=publique -->
# T-0031 — Le coude gauche ne saute plus quand la main gauche revient de son appui

> statut : fait · origine : J-2026-12-30-C · besoin : B-0004 · lu : backlog@aacc2da4 · ref : J-2026-12-30-E

Quand la main gauche rentre de son appui et que le dos est encore penché, son coude saute d'une image à l'autre : 15 cm à chaque lecture de
la partie de l'Opéra, à 16. Qb8+, et jusqu'à 45 cm hors des exemples. La main, elle, ne saute pas, et c'est elle seule que les tests suivent.
Théo avait déjà parlé du coude (D-0013) : à corriger avant qu'il valide la page.

Où regarder : `bend`, dans `src/scene/arm.ts`. Le côté où plie le coude bascule quand l'épaule passe près du poignet. Le bloquant de L-0013,
l'avant-bras dans la table, montre le même coude qui bascule : le corriger d'abord, puis mesurer ce qui reste
(`src/zz/jump.test.ts`, dans `memory/passation/mesures-du-relecteur.patch`).

## Fait quand

- [x] un test suit les coudes pendant des parties entières en exemple, et aucun ne bouge entre deux images de plus que ne l'explique le geste ; la limite est écrite et justifiée
- [x] 16. Qb8+ de l'Opéra est regardé de près, en planche
