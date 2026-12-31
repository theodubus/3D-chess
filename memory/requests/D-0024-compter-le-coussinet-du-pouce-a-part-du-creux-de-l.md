<!-- socle: couche=demandes zone=publique -->
# D-0024 — Compter le coussinet du pouce à part du creux de la paume dans le test de la main posée

> date : 2026-12-31

## Décision demandée

M'autoriser à changer une ligne d'un test automatique, pour qu'il ne prenne plus le coussinet du pouce, celui que tu as approuvé, pour le creux de la paume.

## Contexte

**Le projet.** Une page web en 3D où deux personnages assis à une table jouent une partie d'échecs en déplaçant les pièces à la main, pour le plaisir de la regarder.

**Le chantier.** Il met au propre la main que tu as choisie sur aperçu le 31 décembre : doigts inégaux, pouce plus court, coussinet à sa base, paume marquée. La main est sur les deux joueurs, et les cinq parties d'exemple se jouent en entier sans que rien ne se traverse. Il ne reste que cette ligne avant de publier.

**La question.** Un test écrit pour l'ancienne main, dont la paume était plate, échoue avec la nouvelle, et ne peut pas réussir tant qu'elle a ce coussinet. Je n'ai pas le droit de changer ce que vérifie un test sans ton accord.

Un test automatique pose ici les deux mains sur la table, aux quatre endroits où elles attendent, et mesure à quelle hauteur du bois descend chaque partie. Celui-ci s'appelle « pose ses mains sur le bas de la paume et le bout des doigts, sans que le creux touche ». Il demande trois choses : que rien n'entre dans le bois, que le bas de la paume et le bout des doigts le touchent à deux millimètres près, et que le creux de la paume en reste à plus de cinq.

Pour lui, le « creux » est toute la peau entre 5,2 et 9 centimètres du poignet, base du pouce comprise. Or le coussinet s'avance jusqu'à 6,5 centimètres, et c'est lui qui porte la main, comme sur une vraie : il est à 0,7 millimètre du bois, là où le test en veut cinq.

La ligne compterait ce coussinet à part. Les trois exigences et leurs nombres ne changent pas : il doit toujours ne pas entrer dans le bois, et le vrai creux rester à plus de cinq millimètres. Il en est à sept.

## Éléments cités

- T-0047@8828f1b0 — la tâche de ce travail : donner à la main les proportions d'une vraie
- `src/scene/body.test.ts` — le fichier de tests qui contient la ligne à changer ; aucun autre test existant n'y change

## Où regarder

[La ligne 237 du test, telle qu'elle est aujourd'hui](https://github.com/theodubus/3D-chess/blob/9334fd839c3551d56c6b59e60589e17a39951fd5/src/scene/body.test.ts#L237) : elle range la peau que mène la base du pouce, `thumb01`, avec la paume. Rien d'autre n'est à lire.

## Options

- **Changer la ligne** : le coussinet se compte à part, et le test reste aussi exigeant sur tout le reste. Effort : déjà écrit. Risque : aucun que je voie. Réversible en une ligne.
- **Garder la ligne** : il faut aplatir l'avant du coussinet de cinq millimètres. Effort : reprendre la forme de la main, puis tous les gestes. Risque : perdre le coussinet que tu trouves réussi. Réversible.

## Conséquences

Si tu valides, la nouvelle main est publiée, et je te donne le lien. Si tu refuses, j'aplatis le coussinet et je te montre un aperçu avant de publier. Sans réponse, le travail reste prêt, mais rien n'est publié.

## Recommandation

Valider. Vérifié : avec cette ligne changée, tous les tests passent, et la main posée touche le bois sans y entrer, aux quatre endroits, des deux côtés. Supposé : que la main te plaise autant en vrai que sur l'aperçu, ce que toi seul peux dire en la voyant.

## Réponses possibles

- `valider` — la ligne change, et la nouvelle main est publiée
- `refuser` — le coussinet est aplati, et un aperçu t'est montré avant de publier
- `contexte-insuffisant` — la demande revient à l'agent, qui la réécrit en une demande qui la remplace.
