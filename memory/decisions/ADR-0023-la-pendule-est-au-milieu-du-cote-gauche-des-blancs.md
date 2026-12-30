<!-- socle: couche=decisions zone=publique -->
# ADR-0023 — La pendule est au milieu du côté gauche des blancs, et porte une bascule en bas du côté de qui vient de jouer

> statut : acceptée · date : 2026-12-30 · lu : decisions@cf4187ea

## Contexte

Théo voit que la pendule n'est pas au milieu (T-0032@212286bc) : ADR-0014@a52da4ed la mettait à six centimètres, vers les blancs, parce que les
pièces blanches prises prennent l'autre moitié de ce côté (ADR-0007@d081ced8). Il veut aussi, plus tard, une pendule qu'on frappe (B-0023@fc0da704).

## Décision

- **Elle est au milieu du côté**, à égale distance des deux joueurs. Le reste d'ADR-0014 et d'ADR-0021@12e45a67 tient : le côté, les deux cadrans, le quart de tour.
- **Les pièces blanches prises se rangent après elle**, à quatre centimètres, la place d'une main qui pose une pièce : des files de cinq, au lieu de six, pour ne pas
  aller plus loin qu'avant vers les noirs. Les noires, de l'autre côté, où il n'y a pas de pendule, ne bougent pas : les déplacer aussi changeait des prises
  sans joueur assis, que des tests gardent.
- **Une bascule la surmonte**, une barre claire sur un étrier, un bout devant chaque joueur. Elle est en bas du côté de qui vient de jouer, comme sur une vraie
  pendule, et reste où elle est quand rien ne tourne. Ses pans s'arrêtent plus bas qu'elle ; ils sont à peine plus raides, et les cadrans gardent leur taille.
- **Ce que les mains et les pièces évitent monte jusqu'en haut de la bascule**, douze millimètres plus haut qu'avant.

Écarté, deux boutons au lieu d'une barre : ils ne diraient pas de loin à qui c'est de jouer.

## Conséquences

Personne ne la frappe encore : la bascule change de côté toute seule, d'un coup, au moment où la pendule repart. La main viendra avec B-0023, sans changer sa
forme. Tout est dans `src/scene/clock.ts`, et les files dans `src/scene/pieces.ts`.
