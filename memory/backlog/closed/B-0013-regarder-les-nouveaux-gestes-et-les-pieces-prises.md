<!-- socle: couche=backlog zone=publique -->
# B-0013 — Regarder les nouveaux gestes et les pièces prises dans la page en ligne, et dire si elle te va

> statut : fait · pour : humain · origine : J-2026-12-29-AI · lu : backlog@dcfdbece · ref : ce commit

Théo avait trouvé les gestes peu naturels, les pièces levées trop haut, et les pièces mangées
disparues. Les trois ont changé (ADR-0006@cfb4d352, ADR-0007@d081ced8). La page à regarder :
https://theodubus.github.io/3D-chess/, une fois la pull request du lot fusionnée. Sur téléphone
ou sur ordinateur, « Autre partie », puis par exemple « La partie de l'Opéra » :

- les pièces glissent presque au ras de l'échiquier ; seuls le cavalier, la tour du roque et une
  pièce prise passent par-dessus les autres ;
- une pièce prise se pose à droite de qui l'a prise, et y reste ;
- « Coups spéciaux » montre les deux roques et une promotion.

Un choix à confirmer : si un pion se promeut en dame et que la dame de son camp a été prise, c'est
elle qui revient de la table, comme dans une vraie partie. D-0009@c313a7d5 disait que les pièces
prises restent jusqu'à la fin ; aucune partie en exemple ne montre ce cas.

Une réponse suffit : « ça me va », ou ce qui cloche. Elle coche la dernière case de
B-0002@36ceab91, et ouvre le travail sur la partie jouée en direct par ShallowRed
(B-0003@fce29415).

## Satisfait quand

- [x] Théo dit que les gestes et les pièces prises lui vont, ou ce qui cloche
