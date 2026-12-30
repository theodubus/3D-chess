<!-- socle: couche=decisions zone=publique -->
# ADR-0025 — La pièce prise glisse devant celle qui la pousse, menée par le contact, et s'emporte d'abord si l'autre lui arrive par-dessus

> statut : acceptée · date : 2026-12-30 · lu : decisions@49856306

## Contexte

T-0034@5dc9e29b : Théo voit la pièce prise sauter de quelques millimètres et partir dans une direction étrange, à 4. fxg7. ADR-0020@b61b1092 lui faisait chercher
une place libre autour de la case, dans seize directions, un peu au-dessus de l'échiquier : elle partait à 75 degrés ou plus du sens du coup, le plus souvent.

## Décision

Ce qui suit remplace, dans ADR-0020@b61b1092, le point sur la pièce prise.

- **Le contact mène la pièce.** Elle reste posée sur l'échiquier et n'avance, à chaque image, que de ce qu'il faut pour que ni l'autre pièce ni la main n'y entrent.
  Elle n'a plus ni rythme ni hauteur à elle.
- **Elle part dans le sens du coup**, à 55 degrés près : tout droit d'abord, puis de plus en plus de côté si une voisine ou la main barre la route.
  Droit devant qui prend, elle finirait cachée derrière l'autre : elle s'écarte alors vers les derniers doigts.
- **Elle s'arrête quatre millimètres plus loin que le contact**, sur un petit élan : la place des doigts qui viennent la reprendre.
- **Quand pousser n'a pas de sens, la main l'emporte d'abord**, puis revient jouer, comme on le fait à la main. C'est le cas si l'autre lui arrive par-dessus, et
  qu'elle devrait bondir de plus de neuf millimètres d'une image à la suivante, ou si des voisines ne laissent aucune place. Cela se décide avant le geste,
  sans regarder la main.

Écarté : faire descendre plus tôt la pièce qui prend, pour qu'elle pousse toujours. Les trois exceptions des cinq parties sont des cavaliers qui passent
par-dessus une voisine, tout contre la case : il n'y a pas la place de se poser avant.

## Conséquences

Sur les cinq parties, 43 pièces prises se poussent et trois s'emportent d'abord ; un test nomme ces trois coups, et refuse toute autre exception. Le calcul est
dans `src/scene/push.ts`. Une prise où la main emporte d'abord l'autre dure un peu plus longtemps : la main fait deux allers. Sans joueur assis, rien ne change.
