<!-- socle: couche=backlog zone=publique -->
# T-0047 — La main a les proportions d'une vraie : doigts inégaux, pouce plus court, bosse à sa base

> statut : fait · origine : J-2026-12-31-A · besoin : B-0004 · lu : backlog@26898039 · ref : ce commit

**Tout est choisi** (journal du 31 décembre) : la main de mannequin corrigée, son coussinet, la paume de degré 3, le pli entre le pouce et l'index corrigé, et les doigts tels quels. Théo accepte la licence MIT du volume repris de la main de WebXR (D-0023) : son texte entre dans le dépôt, avec sa source dans `ASSETS.md`. La greffe entière est écartée ; elle reste possible au niveau 3, si le corps devient réaliste, et l'aperçu ne l'a pas jugée équitablement, ses doigts pliés deux fois trop.

Un geste qui change nettement se montre à Théo avant de publier : il l'a lu dans la réponse qui précède son accord.

De la première articulation au bout, en part du majeur ; le modèle, puis trois mains mesurées dans leurs fichiers, puis les chiffres donnés à Théo par un autre agent :

| | modèle, commit:4cd503a | WebXR | MyoSuite | MakeHuman | autre agent |
| --- | --- | --- | --- | --- | --- |
| index | 99 % | 94 % | 92 % | 87 % | 87 % |
| annulaire | 95 % | 94 % | 90 % | 94 % | 86 % |
| auriculaire | 89 % | 77 % | 80 % | 66 % | 66 % |
| pouce, de son premier anneau | 82 % | 56 % | 59 % | 73 % | 61 % |
| premier os du pouce, dans la paume | 39 % | 38 % | 39 % | 32 % | |

La racine du pouce est à 25 millimètres du poignet, contre 44 dans la main de WebXR mise à la même taille.

## La greffe

- **Source** : `@webxr-input-profiles/assets` 1.0.20 sur npm, `dist/profiles/generic-hand/left.glb` et `right.glb`, 2 314 triangles et 25 articulations chacune. Licence MIT, « Copyright (c) 2019 Amazon », lue dans le paquet. Empreintes SHA-256 : `bc67783144944ea1cda54d9247885825ea5fb9d4651469fe7d00be517a5c2b87` et `291790c14f7f88a7f9bd35330c47392ed8e8d395ae6728f4bb7089f1bc1f2b96`.
- **Le script de l'aperçu** : `git show 9334fd8:memory/passation/greffe-main-webxr.mjs.txt`. Il ôte l'ancienne main, pose la neuve sur le même os, et refait les os des doigts au repère que veut `src/scene/arm.ts`. Lancé avec l'échelle 0,9 et `{"reach":1.1,"hook":0.12,"taper":0.5,"gap":-0.007}`.
- **Ce qui reste à régler** : le poignet, où l'anneau brun perce la peau quand la main se penche ; la place des doigts posés, encore un peu en griffe ; la pince, à finir pour des doigts plus fins, qui frôlent la pièce ; puis tous les gestes, à remesurer.
- **Ce qui part avec** : les anneaux bruns de la main, et tout ce que `scripts/models/player.ts` fait au pouce (ADR-0031, ADR-0032). Les tests qui les décrivent n'auront plus d'objet : une demande à Théo avant d'y toucher.

## La main de mannequin corrigée

Deux scripts, l'un après l'autre. Repris dans `scripts/models/hand.ts` et `scripts/models/palm.ts`. D'abord `git show 9334fd8:memory/passation/main-mannequin.mjs.txt`, avec la variante :

```json
{"f_index":{"k":0.93,"v":[-4,-2,1]},"f_middle":{"k":1,"v":[1,1,0]},"f_ring":{"k":0.98,"v":[-1,-5,-2]},"f_pinky":{"k":0.84,"v":[-5,-8,-3]},"thumb":{"k":0.75,"m":1.08,"v":[-3,10,4]},"laidThumb":[-0.074,-0.0422,-0.125],"bump":0}
```

`k` est la longueur des phalanges, `m` celle du premier os du pouce, `v` le déplacement de la base du doigt, en millimètres, vers le dos de la main, vers l'avant et vers le pouce. Puis `git show 9334fd8:memory/passation/coussinet.mjs.txt`, avec `{"scale":1.05,"most":0.038,"palm":1,"round":6,"knuckle":0.0038,"web":40}`. `fround` et `fwrap`, qui touchent aux doigts, ne servent pas. Il coupe chaque triangle de la paume en seize, porte le tour du premier os du pouce, puis la paume, sur la surface de la main de WebXR, arrondit les arêtes, ajoute sur le dos les jointures et leurs tendons, et tend la peau entre le pouce et l'index, poids compris.

Les deux scripts ont leurs chemins en dur, vers un dossier temporaire disparu : les adapter. Reste à régler : le poids, 472 Ko au lieu de 278, que couper moins fin réduirait ; puis tous les gestes, à remesurer.

## La vidéo et les poses

`film.ts` et `film-page.ts`, dans `memory/passation/`, se posent dans `scripts/look/`, avec une copie de `sheet.html` qui charge `film-page.ts` ; `poses.ts` et `poses-page.ts` de même, avec un `<canvas id="c">` : la main seule, en quatre poses, sous quatre angles ou qui tourne. Deux rendus à la fois sur le même `node_modules` se bloquent.

## Fait quand

- [x] la main choisie par Théo est sur les deux joueurs, sa licence et sa source dans `ASSETS.md`
- [x] un test tient ses proportions, des deux mains ; il échoue sur le modèle d'avant
- [x] la main posée touche le bois, celle qui prend une pièce la touche, et les cinq parties entières passent
- [x] elle ressemble à l'aperçu choisi, regardée posée, en train de prendre une pièce, et sous le menton
