<!-- socle: couche=backlog zone=publique -->
# B-0040 — Plusieurs décors au choix, chacun avec ses pièces, sa pendule et, plus tard, ses effets de prise

> statut : ouvert · origine : J-2026-12-31-X · lu : backlog@77c35cce · réserve : après les étapes du niveau 3 qu'elle prolonge ; à placer quand Théo aura confirmé le découpage · trié : L-0022

Idée de Théo. Un décor se choisit dans une liste, et rassemble le lieu, la lumière, le style des pièces et la pendule. Les effets viennent en dernier, « non prioritaire, apres tout le reste » : dans un décor de science-fiction, la case d'une pièce prise devient une trappe où elle tombe, et une autre la fait remonter parmi les pièces prises.

Ce que cela demande au code : `createScene` (`src/scene/scene.ts`) et les formes des pièces (`src/scene/piece-shapes.ts`) n'ont aujourd'hui qu'un seul style, écrit en dur. Un coup est déjà une liste de gestes, retirer, déplacer, poser (ADR-0001) : c'est « retirer » qu'un décor pourrait jouer autrement, la main ne menant alors que sa propre pièce.

## Satisfait quand

- [ ] deux décors complets se choisissent dans la page
- [ ] un décor a sa propre façon de faire disparaître une pièce prise, et la scène égale toujours la partie
