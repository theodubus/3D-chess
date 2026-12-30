<!-- socle: couche=backlog zone=publique -->
# T-0046 — Les anneaux marron du pouce sont là où il se plie

> statut : fait · origine : J-2026-12-30-AK · besoin : B-0004 · lu : backlog@3e7aec5b · ref : ce commit

Théo, avec une capture de la main gauche des blancs posée à côté de l'échiquier : « le pouce à une forme naturelle, se plie à sa base au bon endroit mais le premier anneau marron n'est pas a l'endroit de l'articulation mais au debut de la premiere phalange, normal ? ». Non.

Mesuré sur commit:cc2681a, main droite : le milieu de chaque morceau séparé de la matière `M_Joints`, le long de l'os, contre le pivot de cet os.

| Anneau | au-delà du pivot |
| --- | --- |
| premier du pouce, `thumb02` | 12,4 mm |
| second du pouce, `thumb03` | 8,1 mm |
| les douze des quatre doigts | de -2,4 à 3,5 mm |

**Le défaut est dans le modèle d'origine** : 12,2 et 8,1 millimètres, à notre taille. T-0044 a élargi le pouce sans l'allonger, et ne l'a pas créé.

Ce qu'il faut savoir avant de choisir :

- Théo trouve que le pouce se plie au bon endroit. Ce sont donc les anneaux qui reculent vers les pivots, avec le bord des coques claires qui les entourent, et non les os : déplacer un pivot changerait toutes les prises.
- La forme se change dans `scripts/models/player.ts`, avec celle d'ADR-0031 ; la source et son empreinte sont dans `ASSETS.md`.
- Vers la paume et vers la pulpe, un millimètre de plus change des gestes : 20… Nxe7 de la Toujours verte et 9… fxe6 le montrent les premiers (ADR-0031).

La main se rend comme Théo la voit par `npm run -s look:sheet -- --game 0 --ply 1 --before 19 --tiles 1 --columns 1 --width 900 --height 800 --azimuth 352 --elevation 62 --radius 0.16 --x=-0.3 --z 0.3`.

## Fait quand

- [x] un test veut le milieu de chaque anneau des cinq doigts, le long de l'os, à moins de quatre millimètres du pivot, des deux mains ; il échoue sur le modèle d'avant
- [x] la main touche toujours le bois, le pouce garde sa largeur, et les cinq parties entières passent, aucune valeur attendue changée
- [x] 20… Nxe7 garde sa prise : 40,93 degrés au poignet (40,91 mesurés, la même prise)
- [x] la main posée est regardée comme dans la capture de Théo, puis une main qui prend une pièce et une main sous le menton, où le pouce se plie plus, avant et après
