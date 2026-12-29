<!-- socle: couche=backlog zone=publique -->
# T-0027 — Asseoir les deux joueurs dans la page : ils respirent et regardent l'échiquier

> statut : fait · origine : J-2026-12-29-BX · besoin : B-0004 · lu : backlog@942f7c95 · ref : ce commit

Le corps de Quaternius, gardé par Théo (D-0013), entre dans le projet : la branche `proto/personnage-assis` a montré comment.
Deux joueurs face à face, chacun sa couleur, sur une chaise, les avant-bras sur la table. La page marche sans eux : le
modèle se charge à part, et tant qu'il n'est pas là, ou s'il manque, les pièces se déplacent seules comme aujourd'hui.

Où regarder : l'avant-bras gauche des blancs, que l'essai posait là où est maintenant la pendule (ADR-0014@a52da4ed) ;
les vues « Près » et « Loin », prises de derrière le joueur des blancs, qui les cacherait ; une image à redessiner sans
cesse, quand la page ne dessinait que ce qui change (ADR-0016@b4324114).

## Fait quand

- [x] le modèle est dans le dépôt, sa source, sa licence et sa date dans `ASSETS.md`, et un script le refait à l'octet près
- [x] deux joueurs sont assis dans la page, sans traverser ni table, ni chaise, ni pendule, ni pièces : un test le mesure sur leur peau
- [x] ils respirent, partie arrêtée comprise, et leur regard suit ce qui bouge sur l'échiquier
- [x] les vues de la page montrent l'échiquier et les deux joueurs, sur un téléphone comme sur un ordinateur
