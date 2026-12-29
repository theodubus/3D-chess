<!-- socle: couche=backlog zone=publique -->
# T-0006 — La scène joue chaque coup par pas fixes, et ses pièces restent celles de chess.js

> statut : fait · origine : J-2026-12-29-N · besoin : B-0002 · après : T-0004, T-0005 · lu : backlog@ee18347e · ref : J-2026-12-29-U

La pièce se soulève, suit un arc et se pose. L'animation avance par pas fixes, jamais à
l'horloge murale, et signale la fin de chaque geste : la pendule du mode en direct s'y
branchera. La pièce prise quitte le plateau.

## Fait quand

- [x] un test rejoue le PGN de test de bout en bout, et compare à chaque demi-coup les pièces de la scène à celles de chess.js
- [x] un test montre que le même nombre de pas donne exactement les mêmes positions, quel que soit le découpage du temps
- [x] une planche de captures à pas fixe, regardée, montre un coup simple, une prise, un roque et une promotion
