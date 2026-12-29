<!-- socle: couche=decisions zone=publique -->
# ADR-0019 — Qui ne joue pas suit des habitudes rejouables : sa main gauche change de place, et la main au menton suit le menton

> statut : acceptée · date : 2026-12-29 · lu : decisions@50bad322

## Contexte

Le bras gauche ne doit pas rester figé : c'est le troisième critère de Théo (D-0017@7f043315), qui a aussi demandé de petits
gestes, une main au menton pour réfléchir par exemple, une fois que les deux joueurs joueraient (D-0013@18ce951e). Un joueur est une
posture (ADR-0017@80c41510), et ses mains évitent ce qui est autour d'elles (ADR-0018@24a96c0e).

## Décision

- **Trois places pour la main gauche** : au bord de la table, à côté de l'échiquier, sous le menton. Elle en change toutes les cinq
  à dix secondes. Qui doit jouer et réfléchit pose sept fois sur dix son menton sur sa main, une ou deux secondes après le coup
  d'en face ; qui attend, rarement.
- **Elle ne bouge que si rien ne bouge** : ni pièce, ni main qui joue. Au moment de jouer, elle quitte d'abord le menton, et l'autre
  main ne part que quand elle est presque à la table : parties ensemble, elles se traversaient.
- **La main au menton suit le menton.** La tête continue de respirer et de suivre le jeu ; la main la suit, le coude sur la
  table. Le menton la touche sans s'y enfoncer.
- **Le regard erre** sur l'échiquier quand rien ne bouge, et se lève parfois vers l'autre joueur.
- **Rien n'est tiré au sort pour de vrai.** Chaque joueur a une graine, et la suite repart du début quand on montre une autre
  position : le même instant donne la même image, comme le veut F-0007@e4c47706.

Écarté, reprendre les animations du modèle, assis au repos ou assis qui parle : elles ignorent la table et les pièces, et
la main n'y serait plus où les calculs la croient.

## Conséquences

En direct, un coup joué depuis le menton part une demi-seconde plus tard ; la pendule ne la compte que si elle tourne pendant les gestes.
Les durées et les parts sont des constantes de `src/scene/habits.ts`, les places de la main sont dans `src/scene/seat.ts`. Un autre
petit geste, c'est une place de plus. Pour revenir en arrière, il suffit que `Habits` garde `edge`.
