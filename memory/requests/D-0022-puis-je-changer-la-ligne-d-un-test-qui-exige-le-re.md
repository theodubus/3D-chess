<!-- socle: couche=demandes zone=publique -->
# D-0022 — Puis-je changer la ligne d'un test qui exige le recul de la main que tu as signalé à 4. fxg7 ?

> date : 2026-12-30

## Décision demandée

M'autoriser à changer une ligne d'un test automatique, qui exige aujourd'hui que la main recule pendant la prise 4. fxg7, pour qu'elle exige le contraire.

## Contexte

**Le projet.** Une page web en 3D où deux personnages assis à une table jouent une partie d'échecs en déplaçant les pièces à la main, pour le plaisir de la regarder.

**Le chantier.** Il corrige ce que tu as vu le 30 décembre dans la page en ligne : le bras qui recule au milieu d'une prise, et la main posée au pouce tordu. Le recul est corrigé, et mesuré sur toutes les parties d'exemple ; la main posée suit.

**La question.** Un test écrit la veille, pour une autre correction, contient une ligne qui échoue dès que la main ne recule plus. Je n'ai pas le droit de changer le résultat attendu d'un test sans ton accord.

Un test automatique rejoue ici le coup 4. fxg7 de la partie des coups spéciaux et vérifie des mesures. Celui-ci s'appelle « garde le dos penché pendant que la main contourne la pièce posée pour reprendre l’autre ». Il a été écrit quand le dos du personnage se
balançait : pour prouver que le dos ne suivait plus la main, il vérifiait d'abord que la main, elle, reculait bien d'au moins deux centimètres. C'est justement ce recul que tu as ensuite signalé (« puis recule le bras (???), puis réavance le bras »).

La ligne passerait de « la main recule d'au moins 2 centimètres » à « la main ne recule pas de plus de 1 centimètre », et le nom du test dirait que la main « passe par-dessus » la pièce posée au lieu de la « contourner ». Tout le reste du test, qui surveille le dos, ne change pas.

## Éléments cités

- T-0039@5ff2f76e — la tâche de ce travail : la main ne recule plus entre les deux pièces d'une prise
- `src/scene/seated-play.test.ts` — le fichier de tests qui contient la ligne à changer ; aucun autre test n'y change

## Où regarder

[La ligne 154 du test, telle qu'elle est aujourd'hui](https://github.com/theodubus/3D-chess/blob/3a846dab8cc2fb5757862fc84bdba873347ad229/src/scene/seated-play.test.ts#L154) : elle demande que la main passe 0,02 mètre, donc deux centimètres, plus en arrière que son point de départ. Rien d'autre n'est à lire.

## Options

- **Changer la ligne** : le test interdit le recul que tu as vu, et empêche qu'il revienne. Effort : déjà écrit. Risque : aucun que je voie, le test reste aussi exigeant sur le dos. Réversible en une ligne.
- **Garder la ligne** : la main doit continuer à reculer à 4. fxg7, et la correction ne peut pas être publiée. Effort : défaire la correction. Risque : le défaut reste. Réversible.

## Conséquences

Si tu valides, la correction est publiée avec le reste du travail. Si tu refuses, je la retire et le bras recule comme avant. Sans réponse, je continue le reste, mais rien de ce travail n'est publié.

## Recommandation

Valider. Vérifié : à 4. fxg7, la main monte de sept centimètres et redescend sur l'autre pion sans reculer ; sur les cinq parties d'exemple, son pire recul passe de 94 à 4 millimètres, et rien ne se traverse. Supposé : que le geste te paraisse naturel, ce que toi seul peux dire en le voyant.

## Réponses possibles

- `valider` — la ligne change, et la correction est publiée avec le reste du travail
- `refuser` — la correction est retirée, et la main recule comme avant
- `contexte-insuffisant` — la demande revient à l'agent, qui la réécrit en une demande qui la remplace.
