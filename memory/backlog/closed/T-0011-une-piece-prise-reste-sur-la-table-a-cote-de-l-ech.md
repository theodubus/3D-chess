<!-- socle: couche=backlog zone=publique -->
# T-0011 — Une pièce prise reste sur la table, à côté de l'échiquier

> statut : fait · origine : J-2026-12-29-AD · besoin : B-0002 · lu : backlog@d33864f5 · ref : ce commit

Théo : « une pièce mangée disparaît ». Elle se pose sur la table, du côté de qui l'a prise, à la
suite des précédentes, et y reste. Revenir en arrière la remet en jeu ; un pion promu quitte
l'échiquier de même. La scène ne connaît aujourd'hui que les cases : elle doit apprendre quelles
pièces sont sorties, pour les montrer aussi quand on saute dans la partie. Les tests qui affirment
la disparition ne changent qu'une fois D-0009 validée.

## Fait quand

- [x] un test montre, à chaque demi-coup de la partie de test, que les pièces à côté de l'échiquier sont celles qui manquent à chess.js, en avant comme en arrière
- [x] un test montre qu'elles tiennent toutes sur la table, sans se toucher ni toucher l'échiquier, jusqu'à quinze par camp
- [x] un test montre que la vue de près garde l'échiquier entier, et l'agent a regardé des captures sur ordinateur et téléphone
