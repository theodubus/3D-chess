<!-- socle: couche=backlog zone=publique -->
# T-0077 — Dessiner les 64 cases en deux appels au plus

> statut : fait · origine : J-2027-01-02-L · besoin : B-0053 · lu : backlog@91526fe2 · ref : J-2027-01-02-O

`createBoard`, dans `src/scene/board.ts`, fait un objet par case : 64 appels de dessin sur les 129 de la vue. Les cases claires et les foncées peuvent partir ensemble.

Deux lecteurs retrouvent une case par son nom : `src/scene/board.test.ts`, qui en lit la couleur, et `scripts/transport/game.ts`, qui en lit la place. Une valeur attendue change, et demande l'accord de Théo : « reçoit l’ombre des pièces, et porte la sienne sur la table » compte 65 objets dans l'échiquier, trois ensuite, le cadre et deux dalles d'un seul tenant. Les autres gardent leurs valeurs, lues dans ce qui est dessiné.

## Fait quand

- [x] un essai compte les objets dessinés de l'échiquier, et retrouve la couleur et la place de chaque case dans ce qui est dessiné
- [x] la même vue, avant et après, ne se distingue pas
