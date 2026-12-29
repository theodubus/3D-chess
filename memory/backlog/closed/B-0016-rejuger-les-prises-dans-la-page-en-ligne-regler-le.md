<!-- socle: couche=backlog zone=publique -->
# B-0016 — Rejuger les prises dans la page en ligne, régler le geste si tu veux, et dire si une dame prise peut revenir en jeu

> statut : fait · pour : humain · origine : J-2026-12-29-AL · lu : backlog@d0203bec · ref : J-2026-12-29-AT

Théo trouvait bizarre qu'une pièce prise s'en aille d'abord, et que l'autre ne parte qu'ensuite. Une
prise se fait maintenant d'un seul mouvement : la pièce qui prend part la première, l'autre s'écarte
juste à temps (ADR-0008@eefb40cc). Quand l'autre vient droit sur elle de tout près, les deux partent
ensemble : trois prises sur les 47 des parties en exemple. La page à regarder, une fois la pull request du lot fusionnée :
https://theodubus.github.io/3D-chess/. « Autre partie », puis « La partie de l'Opéra » : le quatrième
et le cinquième coup sont des prises.

Pour régler lui-même le geste : « Réglages », puis « Geste » (ADR-0009@e68ef7ee). « Hauteur » dit de
combien une pièce passe au-dessus des autres, « Saisie » le temps pour la prendre et la poser,
« Vitesse du trajet » le reste. Chaque changement vaut pour le coup suivant. « Copier les réglages »
donne les valeurs à renvoyer à l'agent, qui en fait celles de la page.

Le 29 décembre 2026, avant la fusion, Théo a dit : « Ça me fait toujours bizarre d'enlever la piece
avant de prendre juste apres, y'a d'autres façons de faire ? » La page en ligne était encore
l'ancienne, où la pièce prise s'en va d'abord. À lui redemander sur la nouvelle. S'il n'y croit
toujours pas, trois autres façons, la pièce qui prend arrivant chaque fois avant que l'autre parte :

- **Au-dessus** : elle vient se tenir au-dessus de la case, l'autre sort par-dessous, elle descend.
  Toujours possible, mais elle monte haut, ce que Théo reprochait. Conseillée si la nouvelle ne va pas.
- **En poussant** : elle pousse l'autre hors de sa case, et la main ramasse ensuite la pièce poussée.
  La plus proche d'un joueur pressé, mais souvent sans place, les cases voisines étant prises.
- **Sur place** : la pièce prise s'efface quand l'autre arrive, et réapparaît sur la table. La plus
  simple, la moins réaliste.

La promotion est tranchée : la dame prise revient de la table (D-0011@f379d86d), comme aujourd'hui.

Le 29 décembre, il a revu la page en ligne : elle lui va (D-0012), et aucune des trois autres façons
n'est à faire.

La réponse sur les prises coche la dernière case de B-0002@36ceab91.

## Satisfait quand

- [x] Théo dit que les prises lui vont, ou ce qui cloche
- [x] Théo dit si une dame prise revient en jeu, ou si une neuve apparaît
