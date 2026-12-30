<!-- socle: couche=decisions zone=publique -->
# ADR-0029 — La main posée a les plis d'une main au repos, et la main gauche va au menton par un chemin qui monte d'abord, juste après un coup

> statut : acceptée · date : 2026-12-30 · lu : decisions@27d90f95

## Contexte

T-0040@b094adf2 : Théo trouve les pouces « complètement bizarres », et les doigts « un peu trop pliés » sur la table. Le bout du pouce était visé trop près de sa racine : il partait en arrière et se repliait à 106 degrés, quand un vrai pouce s'arrête vers cinquante. Les doigts se
pliaient jusqu'à 78 degrés depuis que la paume est descendue (ADR-0026@50eedd80).

La commande de mesure montre aussi la main gauche partir vers le menton puis revenir sans y toucher, à un demi-coup sur cinq. L'envie de changer de place lui venait pendant le coup d'en face, et ne se suivait qu'au silence d'après, quatre dixièmes de seconde avant de jouer.

## Décision

- **La forme de la main posée se calcule à partir des plis voulus**, et non l'inverse : trente degrés environ au premier pli des doigts, dix-sept au second, douze et neuf au pouce, écarté de vingt degrés. C'est le bas de la position de fonction de la main, telle que la donnent les
  manuels de rééducation (Norkin et Levangie, 1992, cités par « Biomechanics of the hand », OUHSC ; lue par un résumé de recherche, la page étant hors du réseau de la session). La paume reste à plat au lieu de plonger, les jointures cinq centimètres au-dessus du bois.
- **Le pouce posé se cambre vers le haut**, et celui du poing sous le menton longe l'index, plié à la seconde phalange, au lieu de rentrer dans la paume. La main qui tient une pièce ne change pas.
- **Vers le menton, la main monte d'abord, puis avance et arrive par-dessous** ; au retour, l'inverse. Le trajet prend une seconde, trois dixièmes de plus. Le coude, qui passe de derrière à devant, y va quatre fois moins vite.
- **Elle change de place juste après son propre coup**, et jamais quand elle va jouer : elle a alors tout le coup d'en face pour y être. Une main qui a dû s'effacer devant l'autre joueur rentre au bord de la table.

Écarté : garder la paume plongeante et n'allonger que les doigts. Les jointures y étaient si basses que les doigts repartaient vers le haut avant de redescendre.

## Conséquences

Deux tests bornent les plis, à toutes les places d'une main posée et pour toutes les pièces tenues ; un autre veut qu'une main partie au menton y arrive. En lecture, la main va moins souvent au menton, et n'en revient plus en chemin, sauf trois fois sur 182 demi-coups où le joueur d'en face vient
jouer juste là : elle s'efface. En direct, un coup qui tombe pendant qu'elle monte la fait encore revenir.

Trois places ont reculé d'un à deux centimètres pour des doigts plus longs : `SUPPORT.right` et les deux `RETREAT`, de `src/scene/seat.ts`. Pour revenir en arrière : les points `laid` et `PINCH.flat` de `src/scene/arm.ts`, `TO_CHIN`, et `AWAY` de `src/scene/trip.ts`.
