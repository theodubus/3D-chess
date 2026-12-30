<!-- socle: couche=decisions zone=publique -->
# ADR-0021 — La pendule est tournée vers l'échiquier, et la vue « Près » montre les deux joueurs avec elle

> statut : acceptée · date : 2026-12-30 · lu : decisions@bbfc429f

## Contexte

Les vues sont passées du dos des blancs au côté (ADR-0017@80c41510), et la pendule, tournée vers les joueurs
(ADR-0014@a52da4ed), ne s'y voyait plus que par la tranche. Sur un téléphone, « Près » coupait les deux têtes.

## Décision

- **La pendule tourne d'un quart de tour** : un pan vers l'échiquier, comme en tournoi. Elle se lit de face d'où regarde la
  page, et de biais de la place de chaque joueur. Sa forme, sa place et ses cadrans ne changent pas.
- **« Près » montre l'échiquier, les deux têtes et les quatre mains**, sur un téléphone comme sur un ordinateur : prise de plus
  loin, à soixante et un degrés de côté. De plus près, une tête sortait du cadre ; de plus face, celle des blancs cachait la pendule.
- **Un test dit ce que chaque vue montre** : têtes, mains, et les deux cadrans, à moins de quarante-cinq degrés de face et presque
  rien devant.

Écarté, la pendule de l'autre côté de l'échiquier, où aucune tête ne la cacherait jamais : les tests la veulent à la gauche des blancs,
où ADR-0014 l'a mise.

## Conséquences

L'échiquier est plus petit à l'ouverture qu'au niveau 1 : on s'en approche au doigt ou à la molette. Vue de chez les blancs ou de
chez les noirs, la pendule se lit mal ; elle s'y lisait bien avant. Tout tient dans `src/scene/settings.json` et une ligne de
`src/scene/scene.ts`.
