<!-- socle: couche=backlog zone=publique -->
# T-0040 — La main posée a l'air au repos : un pouce à sa place, des doigts moins pliés

> statut : fait · origine : J-2026-12-30-X · besoin : B-0004 · lu : backlog@26898039 · ref : ce commit

Théo, avec deux captures de la main gauche des noirs posée à côté de l'échiquier, à 1… d5 de la partie des coups spéciaux : « les pouces sont complètement bizarres et mal placés, c'était pas le cas avant, si ? » et « les doigts sont peut
être un peu trop pliés, la pose de la main est pas naturelle d'une main au repos sur une table ».

Mesuré sur 370e046 et sur 770368e, la version d'avant T-0036, à la place `REST` :

| Angle, en degrés | modèle tel quel | avant T-0036 | maintenant |
| --- | --- | --- | --- |
| base du pouce, contre l'axe de la main | 36 | 107 | 107 |
| premier pli du pouce | 0 | 105 | 106 |
| base des quatre doigts, contre l'axe | 3 à 7 | 4 à 12 | 21 à 30 |
| premier pli des quatre doigts | 0 à 10 | 28 à 65 | 51 à 78 |

- **Le pouce était déjà ainsi**, à l'identique dans les images de 95bd881, la première version assise en ligne. Il mesure 120 millimètres, et `laid`, dans `src/scene/arm.ts`, lui fait finir à 76 de sa racine : il part vers l'arrière et se replie
  presque en deux. Dans l'essai du 29 décembre, `proto/personnage-assis`, son bout était visé à côté de l'index.
- **Les doigts, eux, se sont pliés avec T-0036** : la paume est descendue, et leur bout est resté aussi près d'elle.

La main se rend comme Théo la voit par `npm run -s look:sheet -- --game 4 --ply 3 --before 10 --tiles 1 --columns 1 --azimuth 172 --elevation 62 --radius 0.13 --x 0.31 --z=-0.31`, puis `--azimuth 55 --elevation 24` ; le pouce se voit de profil
par `--azimuth 270 --elevation 14`. Le pouce de la main qui tient une pièce, et celui de la main sous le menton, passent par le même calcul : à regarder aussi.

Le test « pose ses mains sur le bas de la paume et le bout des doigts, sans que le creux touche », de `src/scene/body.test.ts`, doit continuer à passer tel quel.

## Fait quand

- [x] un test borne, à chaque place où une main se pose et des deux côtés, l'angle de la base du pouce et chaque pli des cinq doigts, par des limites tirées d'une source sur la main au repos ; il échoue sur le code d'avant
- [x] la main touche toujours le bois comme le veut T-0036, et les parties entières passent toujours
- [x] la main posée est regardée sous les deux angles des captures de Théo et de profil, avant et après, et de même la main qui tient une pièce et celle sous le menton
