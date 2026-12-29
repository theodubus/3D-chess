<!-- socle: couche=decisions zone=publique -->
# ADR-0002 — Le cavalier se dessine en code, comme les autres pièces, tant que Théo n'en veut pas un autre

> statut : acceptée · date : 2026-12-29 · lu : decisions@719c8fa0

## Contexte

Le cadrage dit que le cavalier demande un modèle, les autres pièces se tournant en code. Le
seul hôte de modèles que le réseau de la session autorise, quaternius.com, n'a pas de jeu
d'échecs dans sa liste de packs. opengameart.org en a, annoncés CC0 par une recherche, mais il
est refusé : ni la page ni la licence n'ont pu être lues.

## Décision

Le cavalier est une tête de profil, découpée dans un contour, biseautée et affinée vers les
naseaux, posée sur le même socle que les autres. Sur les captures regardées, on le reconnaît
sur ordinateur comme sur téléphone, dans les deux couleurs. Chaque camp tourne ses pièces vers
sa droite, pour que la caméra voie ce profil. Aucun modèle ne s'ajoute donc, ni `ASSETS.md`
(F-0003@04faaa0c).

## Conséquences

Les six pièces ont le même style et rien à télécharger. Si le cavalier déplaît à Théo, qui
juge le rendu (F-0009@83b87237) : redessiner son contour, dans `src/scene/piece-shapes.ts`, ou
autoriser opengameart.org et y lire la licence d'un modèle ; seule la fonction `knight`
changerait.
