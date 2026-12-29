<!-- socle: couche=decisions zone=publique -->
# ADR-0010 — La tour du roque contourne son roi par derrière, au ras de l'échiquier, une fois le roi posé

> statut : acceptée · date : 2026-12-29 · lu : decisions@349a3bc6

## Contexte

Théo trouve bizarre le trajet de la tour quand on roque (J-2026-12-29-AQ@34c1b8fb, T-0017@541e3f4f) : elle monte
à plus de dix centimètres, par-dessus le roi, et au grand roque presque tout droit d'abord.
ADR-0006@cfb4d352 avait écarté le contournement, la ligne droite suffisant ; ce jugement le rouvre, pour
le roque seulement.

## Décision

- Le roi se pose, puis la tour part, comme avant : c'est l'ordre des règles, et une seule main le fait.
- Vue de dessus, la tour va au plus court en gardant 3 mm entre elle et le roi, l'écart d'une prise
  (ADR-0008@eefb40cc) : tout droit, puis un arrondi derrière lui, puis tout droit jusqu'à sa case. Elle
  passe entre lui et le bord, sur le cadre : devant, il y a des pions.
- Elle ne s'élève que de la hauteur réglée, 8 mm aujourd'hui, comme toute pièce que rien ne gêne.
- La scène reconnaît le roque à la tour elle-même : elle seule se pose juste derrière un roi qu'elle
  vient de croiser. Les gestes d'un coup, et leurs tests, ne changent pas.

Écarté, les deux pièces d'un seul mouvement, essayé en planches sur les deux roques : la tour part
pendant que le roi avance encore, et le roque dure 0,76 seconde au lieu de 1,1. Mais elle part loin du
roi : il y faudrait deux mains, que le joueur du niveau 2 n'aura pas.

## Conséquences

La place est comptée : au plus près du bord, il reste 0,6 mm entre la tour et la fin du cadre. Un roi ou
une tour plus larges, ou un cadre plus étroit, demanderaient de revoir l'écart ; un test le dirait. Un
trajet peut maintenant suivre un chemin courbe, dit par `way` dans `src/scene/carry.ts`. Pour revenir en
arrière, il suffit que `castlingWay`, dans `src/scene/pieces.ts`, n'en rende aucun.
