<!-- socle: couche=decisions zone=publique -->
# ADR-0006 — Une pièce suit un seul arc, au ras de ce qu'elle survole, et ne survole que ce qui la toucherait

> statut : acceptée · date : 2026-12-29 · lu : decisions@f517317a

## Contexte

Théo trouve les gestes peu naturels et les pièces levées trop haut (J-2026-12-29-AD@4f544a1d) ; D-0009@c313a7d5
valide un geste au ras de l'échiquier (T-0010@fc870f01). Le trajet d'ADR-0003@9411f757 survolait
toute voisine à moins d'une case, montait d'abord et avançait ensuite.

## Décision

- Une pièce prend la place d'un cylindre : le plus grand rayon de sa forme, et sa hauteur. Elle
  n'en survole une autre que si les deux cylindres se rencontreraient sur la ligne droite. Seuls le
  cavalier, la tour du roque et une pièce qui quitte l'échiquier ou y arrive le font.
- Au plus haut de son arc, elle passe 8 mm au-dessus de ce qu'elle survole, l'échiquier compris :
  sur un chemin libre, elle monte donc de 8 mm. Ailleurs sur l'arc, elle peut passer plus près, sans
  jamais toucher.
- Elle avance pendant qu'elle monte, sur un seul arc. Elle ne monte ou ne descend plus vite que si
  un obstacle est tout près du départ ou de l'arrivée, et de ce côté-là seulement.
- La tête du cavalier recule de 2 mm sur son socle : elle en dépassait assez pour qu'une dame ou un
  roi, passant en diagonale à côté, doive sauter par-dessus pour moins de deux millimètres.

## Conséquences

Contourner une pièce plutôt que la survoler reste possible, mais demanderait une courbe vue de
dessus : non retenu, la ligne droite suffit à tous les coups des échecs. La hauteur, la durée et la
finesse du trajet sont des constantes de `src/scene/carry.ts`. Le geste se défait par un commit
inverse, avec ses tests.
