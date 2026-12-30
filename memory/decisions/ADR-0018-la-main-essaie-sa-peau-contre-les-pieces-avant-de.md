<!-- socle: couche=decisions zone=publique -->
# ADR-0018 — La main essaie sa peau contre les pièces avant de bouger, et garde la prise et le chemin les plus simples qui ne touchent rien

> statut : acceptée · date : 2026-12-29 · lu : decisions@0af68f37

## Contexte

Les deux joueurs doivent jouer toute une partie à la main sans que rien ne se traverse : c'est le premier critère de Théo
(D-0017@7f043315). Dans l'essai, l'avant-bras passait de deux centimètres à travers le haut des
pièces, et ce que faisaient les doigts n'était pas mesuré (J-2026-12-29-AX@b66c2b92, J-2026-12-29-AY@089d64e6).

## Décision

- **Avant de bouger, la main essaie.** À chaque trajet, elle pose sa peau, cinq cents points lus sur la maille, contre le vrai
  contour de ce qui est sur la table et contre les trois autres bras. Elle garde la prise la plus naturelle qui ne touche rien
  du départ à l'arrivée, parmi cent quarante, puis la hauteur la plus basse pour aller et revenir.
- **Une prise se mène d'une seule main**, à la place d'ADR-0008@eefb40cc quand un joueur est assis : elle porte la pièce qui
  prend, écarte l'autre au dernier moment, la pose, puis repart avec l'autre, qui l'attend.
- **La tour qui roque passe un centimètre et demi plus loin de son roi** que ne le veut ADR-0010@87aa2bfd, la place d'un doigt.
  Portée, elle dépasse alors le bord de l'échiquier, ce qui ne gêne pas.
- **La promotion se fait de la main gauche.** Les pièces sorties d'une couleur sont à la droite de l'adversaire
  (ADR-0007@d081ced8), donc à la gauche de leur joueur : la droite n'atteignait pas le bout des files.
- **Les autres mains cèdent la place** : celle qui ne joue pas s'appuie plus loin quand le corps se penche au-dessus d'elle, et
  celles d'en face reculent quand on joue juste devant elles.
- **Le geste est fini quand la pièce est posée.** La main rentre ensuite, pendant que l'autre joueur commence : la pendule du
  direct ne compte pas ce retour.

Écarté, un moteur physique : il rendrait les pièces mobiles, et la scène doit rester celle de chess.js
(F-0007@e4c47706).

## Conséquences

Sur les cinq parties en exemple, le plus grand écart mesuré est de deux millimètres, un bout de doigt contre la pièce qu'il
lâche ; un test l'arrête à trois. Un coup dure deux secondes, contre une. Chercher un chemin prend un ou deux centièmes de
seconde au départ d'un coup, et jusqu'à sept pour un roque, sur un ordinateur ; plus sur un téléphone. Les constantes sont dans `src/scene/seat.ts` et `src/scene/grasp.ts` ;
sans joueur assis, les trajets d'avant restent, avec leurs tests.
