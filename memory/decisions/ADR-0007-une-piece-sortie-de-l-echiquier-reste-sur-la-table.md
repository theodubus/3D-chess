<!-- socle: couche=decisions zone=publique -->
# ADR-0007 — Une pièce sortie de l'échiquier reste sur la table, à la droite de qui l'a prise, et une promotion la remet en jeu

> statut : acceptée · date : 2026-12-29 · lu : decisions@447f5d00

## Contexte

Théo ne veut pas qu'une pièce mangée disparaisse (J-2026-12-29-AD@4f544a1d), et D-0009@c313a7d5
valide qu'elle reste sur la table, du côté de qui l'a prise (T-0011@61fe15bb). La scène ne
connaissait que les cases : un saut dans la partie ne pouvait pas montrer les pièces sorties.

## Décision

- Le jeu sait quelles pièces sont sorties, et à quelle place : `src/game/aside.ts` les range par
  couleur, dans l'ordre où elles sortent. La scène les reçoit avec la position, par `show`, et suit
  la même règle pendant les gestes : jouer jusqu'à un coup ou y sauter donne la même table, un test
  le montre.
- Elles se posent en files de six le long du bord de l'échiquier, à la droite de l'adversaire, du
  milieu vers lui. Quatre files suffisent aux vingt-trois pièces qu'un camp peut perdre si ses huit
  pions se promeuvent d'abord. L'autre moitié de chaque côté reste libre, pour la pendule à venir.
- Un pion promu sort de même, avec les autres pièces de sa couleur. La nouvelle pièce est celle qui
  attend sur la table, s'il y en a une du même type ; sinon, elle apparaît à la place où la suivante
  se poserait. Une place rendue sert à la pièce suivante.
- Les pièces sorties forment un groupe à part, `aside`, que la scène pose sur la table : les enfants
  de `pieces` restent les seules pièces de l'échiquier.

Cela remplace le dernier point de la décision d'ADR-0003@9411f757, qui faisait disparaître la pièce
prise ; le reste de cette décision tient. Le trajet, lui, suit ADR-0006@f85d954d.

## Conséquences

Au niveau 2, la main posera la pièce prise au même endroit, à portée de qui l'a prise. Les distances
sont des constantes de `src/scene/pieces.ts`. Une partie qui part d'une position composée, par une
balise FEN, commence sans pièce sortie : rien ne dit lesquelles y manquent.
