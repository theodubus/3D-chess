<!-- socle: couche=demandes zone=publique -->
# D-0009 — Changer le geste des pièces, et les tests qui affirment celui d'aujourd'hui

> date : 2026-12-29

## Décision demandée

Changer la façon dont les pièces bougent, et avec elle les tests qui exigent le geste d'aujourd'hui.

## Contexte

**Le projet.** 3D-chess est une page web en 3D où deux personnages stylisés, assis à une table,
joueront une partie d'échecs en déplaçant les pièces à la main.

**Le chantier.** La page rejoue une partie depuis le 29 décembre 2026, sans personnage pour
l'instant. Tu l'as regardée ce jour-là, et tu as dit que les mouvements sont peu naturels, que chaque
pièce est levée bien haut, et qu'une pièce mangée disparaît. L'agent veut corriger ces trois points
avant de passer à la partie jouée en direct.

**La question.** Des tests automatiques exigent le geste que tu critiques, et l'agent n'a pas le
droit de changer ce qu'un test attend sans ton accord.

Le geste proposé : une pièce glisse presque au ras de l'échiquier, en montant et en avançant d'un même
mouvement. Elle ne passe par-dessus une autre que si celle-ci lui barre vraiment le chemin : le
cavalier, et la tour quand on roque. Une pièce prise est posée sur la table, à côté de l'échiquier,
du côté du joueur qui l'a prise, et elle y reste jusqu'à la fin.

## Éléments cités

- T-0010@74954163 — la tâche qui fait avancer les pièces au ras de l'échiquier.
- T-0011@d8877cec — la tâche qui garde les pièces prises sur la table.

Les tests qui changeraient, dans `src/scene/carry.test.ts` :

- `soulève la pièce avant de l’avancer, et la pose après`
- `suit un arc, le plus haut au milieu, au-dessus de la hauteur demandée`
- `garde sa taille à une pièce qui reste, et change celle qui entre ou qui sort`
- `dure plus longtemps quand la pièce va plus loin, ou plus haut`

Et dans `src/scene/pieces.test.ts` :

- `dit la fin d’un geste une seule fois, au pas qui pose la pièce`
- `soulève à peine une pièce que rien ne gêne, et haut celle qui en survole une`
- `sort une pièce prise par le bord le plus proche, côté %s`
- `fait entrer une pièce neuve depuis le côté, invisible au départ`

## Où regarder

- [La page, telle que tu l'as jugée](https://theodubus.github.io/3D-chess/) : rejouer « La partie de
  l'Opéra » montre les trois défauts. Les tests n'ont pas besoin d'être lus.

## Options

- **Valider** : un lot de travail de l'agent ; le risque est que le nouveau geste ne te plaise pas
  non plus du premier coup ; réversible, par un commit inverse.
- **Refuser** : aucun effort ; la page garde le geste d'aujourd'hui, avec ses défauts ; réversible.

## Conséquences

Si tu valides, l'agent change le geste et ces huit tests, puis te redonne la page à juger. Si tu
refuses, rien ne bouge. Sans réponse, ce travail attend, et la partie en direct avec lui.

## Recommandation

Valider. Vérifié : dans le code, une pièce survole toute voisine à moins d'une case de son trajet,
même quand elle pourrait passer à côté, ce qui explique la hauteur. Supposé : que poser les prises à
côté de l'échiquier est bien ce que tu attends ; si tu préfères autre chose, dis-le avec ta réponse.
Les tests qui comparent les pièces à la vraie partie et ceux qui les empêchent de se traverser ne
changent pas.

## Réponses possibles

- `valider` — le geste change, et les huit tests nommés avec lui.
- `refuser` — le geste reste celui d'aujourd'hui.
- `contexte-insuffisant` — la demande revient à l'agent, qui la réécrit en une demande qui la remplace.
