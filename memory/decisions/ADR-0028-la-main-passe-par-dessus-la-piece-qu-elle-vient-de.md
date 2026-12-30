<!-- socle: couche=decisions zone=publique -->
# ADR-0028 — La main passe par-dessus la pièce qu'elle vient de poser, les doigts moins ouverts, plutôt que de reculer

> statut : acceptée · date : 2026-12-30 · lu : decisions@3f4b7977

## Contexte

T-0039@8575eb18 : à 4. fxg7, Théo voit le bras avancer, reculer, puis réavancer entre le pion que la main vient de poser et celui qu'elle va prendre. ADR-0026@50eedd80 avait caché ce détour au dos sans l'ôter à la main, et noté qu'aucun
trajet plus haut ne passait. La mesure de tous les mouvements en montre d'autres : 144 millimètres de trop à 20… Nxe7 de la Toujours verte, contre 99 à 4. fxg7.

Sondé sur les 54 trajets d'une pièce à l'autre des cinq parties, ce n'est pas la hauteur qui manquait. Neuf reculaient ou s'écartaient. La main s'y ouvrait toujours en grand, neuf millimètres de chaque côté, et ses doigts butaient sur les voisines ; ou elle échouait
tout près de la pièce, pour quelques millimètres pris dans l'air qu'on lui demande de laisser, sans rien toucher.

## Décision

Un trajet a trois libertés de plus que celles d'ADR-0020@b61b1092, dans `src/scene/trip.ts` :

- **les doigts s'ouvrent en grand, à moitié ou à peine** : en grand si rien ne gêne ;
- **la main s'écarte aussi de côté**, et de moins : un centimètre et demi, au lieu de trois au moins, et seulement vers soi ou devant ;
- **tout près des deux bouts, elle frôle ses voisines de plus près**, de trois millimètres en tout : c'est l'air qu'elle leur laisse, pas la pièce.

**La main qui joue monte plutôt que de s'écarter** : pour elle, un écart coûte deux fois sa longueur. Vu de la table, un bras qui revient sur ses pas se remarque ; une main qui passe six centimètres plus haut, non. Les autres mains gardent les
coûts d'avant.

**Un test tient toute main vide qui joue**, sur les cinq parties et les deux en direct : son chemin, vu d'en haut, ne s'allonge pas de plus de 25 millimètres, et ne revient pas de plus de dix.

Écartés : pousser la pièce prise ailleurs, la prendre autrement, ou l'emporter d'abord. Aucun n'est plus nécessaire, et le dernier changeait l'ordre des gestes.

## Conséquences

Sur 369 trajets à vide, le pire s'allonge de 23 millimètres et revient de quatre ; avant, 144 et 94. À 4. fxg7, la main monte de sept centimètres et redescend, sans reculer. Rien ne se traverse, avec les mêmes tolérances. Chercher demande 14 % d'essais de plus en tout, et le
pire coup, à peu près autant qu'avant.

Le dos garde l'inclinaison d'ADR-0026@50eedd80 entre deux pièces : la main qui monte le ferait encore bouger. Restent les détours d'une main qui tient une pièce, comme 9… fxe6, qu'aucune de ces libertés ne touche : T-0042@148055ef. Pour revenir en arrière : `OPENS`, `ASIDES`,
`GRAZE` et `ASIDE_COST`.
