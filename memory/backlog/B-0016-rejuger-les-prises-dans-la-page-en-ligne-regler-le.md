<!-- socle: couche=backlog zone=publique -->
# B-0016 — Rejuger les prises dans la page en ligne, régler le geste si tu veux, et dire si une dame prise peut revenir en jeu

> statut : ouvert · pour : humain · origine : J-2026-12-29-AL · lu : backlog@d0203bec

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

Une question reste sans réponse depuis B-0013@663e6f17 : quand un pion devient dame et que la dame de
son camp a été prise, c'est elle qui revient de la table, comme dans une vraie partie. L'autre choix :
une dame neuve apparaît, et la dame prise reste sur la table jusqu'à la fin, comme D-0009@c313a7d5 le
disait des pièces prises.

Une réponse suffit : « ça me va » ou ce qui cloche, et « la dame prise » ou « une dame neuve ». La
première coche la dernière case de B-0002@36ceab91.

## Satisfait quand

- [ ] Théo dit que les prises lui vont, ou ce qui cloche
- [ ] Théo dit si une dame prise revient en jeu, ou si une neuve apparaît
