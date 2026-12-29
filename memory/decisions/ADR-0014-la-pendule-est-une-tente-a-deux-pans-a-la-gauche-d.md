<!-- socle: couche=decisions zone=publique -->
# ADR-0014 — La pendule est une tente à deux pans, à la gauche des blancs, et ses chiffres sont des formes

> statut : acceptée · date : 2026-12-29 · lu : decisions@20b242fd

## Contexte

T-0023@29a3b2c9 demande une pendule qui se lise dans les deux vues de la page, sur un téléphone compris. ADR-0007@d081ced8
lui a gardé la moitié de chaque côté de l'échiquier que les pièces prises n'occupent pas. Sur un téléphone, la vue
« Près » ne montre qu'une dizaine de centimètres à côté du plateau : une pendule de tournoi, large de deux cadrans, n'y
tient pas.

## Décision

- Les deux cadrans sont l'un au-dessus de l'autre, sur un pan incliné de 9,8 centimètres de large, face à qui regarde.
  Le temps de chacun est de son côté de la table : celui des blancs en bas, vu de chez eux.
- Elle a deux pans, comme une tente : de chez les noirs, elle se lit pareil, leur temps en bas.
- Elle est à la gauche des blancs. À leur droite, les pièces noires prises se dresseraient devant elle.
- Le cadran clair est aux blancs, le sombre aux noirs. Celui qui tourne est allumé, l'autre terne. Leurs couleurs ne
  dépendent pas de la lumière de la scène, que le panneau règle.
- Les chiffres sont des formes à sept barres, refaites quand le temps affiché change, sans police ni image : la scène se
  construit toujours sans navigateur, un test lit les chiffres sur leur dessin, et ils restent nets de près.
- Une pièce qui la croise passe par-dessus, comme par-dessus une autre pièce. Masquée, elle ne gêne rien : une partie
  rejouée d'un PGN n'a pas de pendule.

Écarté, une pendule couchée le long de l'échiquier, un cadran devant chaque joueur : vu de trois quarts, son texte
partirait en diagonale.

## Conséquences

Elle affiche jusqu'à 99:59 ; une cadence plus longue demanderait des chiffres plus étroits. À partir de la septième pièce
blanche prise, la deuxième file se range derrière elle et s'y cache en partie. Tout est dans `src/scene/clock.ts` ; sa place
et sa taille y sont des constantes. Au niveau 2, l'avant-bras gauche
des blancs, que l'essai posait là (B-0004@2397b9db), devra lui laisser la place.
