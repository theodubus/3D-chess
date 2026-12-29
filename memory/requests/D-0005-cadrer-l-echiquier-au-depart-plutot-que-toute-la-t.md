<!-- socle: couche=demandes zone=publique -->
# D-0005 — Cadrer l'échiquier au départ, plutôt que toute la table

> date : 2026-12-29

## Décision demandée

À l'ouverture de la page, la caméra montre-t-elle l'échiquier de près, la table coupée par
les bords de l'image, plutôt que la table entière avec ses pieds ?

## Contexte

**Le projet.** 3D-chess est une page web en 3D où deux personnages stylisés, assis à une
table, joueront une partie d'échecs en déplaçant les pièces à la main, sur ordinateur comme
sur téléphone.

**Le chantier.** La page montre depuis le 29 décembre 2026 une table éclairée, que tu as vue ;
l'échiquier et ses trente-deux pièces viennent de s'y poser. Restent l'animation des coups,
les commandes de lecture, puis une caméra qui se tourne et s'approche à la main.

**La question.** Quand la table était seule, l'agent a réglé la caméra pour la montrer en
entier, et des tests l'exigent. Maintenant qu'on regarde une partie, les pièces sont petites :
sur un téléphone tenu droit, le roi fait une vingtaine de pixels de haut, et l'échiquier
moins de la moitié de la largeur.

De près, l'échiquier est à peu près deux fois plus grand, et les pieds de la table sortent de
l'image. La direction du regard ne change pas. Quand les personnages arriveront, assis
autour de la table, il faudra de toute façon choisir un nouveau cadre.

## Éléments cités

- T-0009@c2ea40e8 — la tâche à venir qui permet de tourner la caméra à la main, et règle la
  vue de départ ; c'est elle qui ferait ce changement.
- `montre toute la table, sans la perdre au loin` — le test de `src/scene/camera.test.ts`,
  essayé sur quatre formats d'écran, qui exige aujourd'hui les huit coins de la table dans
  l'image ; il exigerait les coins de l'échiquier, pièces comprises.

## Où regarder

- [Les deux cadres, sur ordinateur et sur téléphone](https://github.com/theodubus/3D-chess/blob/b1e89fd2b0fd0bec7d15d4f9f877a36be69d95fc/memory/archives/vues-table-ou-echiquier.jpg) : en haut, la table entière,
  comme aujourd'hui ; en bas, l'échiquier de près.

## Options

- **L'échiquier de près** : quelques minutes de travail de l'agent, dans une tâche déjà
  prévue ; le risque est de perdre l'effet de scène, la table se voyant moins ; réversible,
  c'est un réglage et un test.
- **La table entière** : aucun effort ; le risque est qu'on suive mal la partie sur
  téléphone sans s'approcher à la main ; réversible de même.

## Conséquences

Si tu valides, la page s'ouvrira sur l'échiquier, et le test nommé plus haut changera avec
elle. Si tu refuses, elle s'ouvrira sur la table entière, et il faudra s'approcher à la main,
une fois T-0009 faite. Sans réponse, le cadre reste celui d'aujourd'hui, et l'animation des
coups avance quand même.

## Recommandation

Valider. Vérifié : les deux images sont des rendus de la vraie scène, et les six formes de
pièces se distinguent dans les deux cadres. Supposé : que sur l'écran d'un vrai téléphone, le
cadre large fatigue l'œil ; toi seul peux le dire.

## Réponses possibles

- `valider` — la page s'ouvre sur l'échiquier de près, et le test de la caméra change.
- `refuser` — la page s'ouvre toujours sur la table entière.
- `contexte-insuffisant` — la demande revient à l'agent, qui la réécrit en une demande qui la remplace.
