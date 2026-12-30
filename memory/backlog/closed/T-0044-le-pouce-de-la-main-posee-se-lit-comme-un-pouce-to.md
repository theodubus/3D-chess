<!-- socle: couche=backlog zone=publique -->
# T-0044 — Le pouce de la main posée se lit comme un pouce : tourné vers les doigts, plus large et plus ouvert

> statut : fait · origine : J-2026-12-30-AH · besoin : B-0004 · lu : backlog@26898039 · ref : ce commit

Théo, avec une capture de la main droite des blancs vue de haut, à 1. e4 : « juste le pouce on dirait un doigt, lié au personnage quaternus, a ta manière de s'en servir/configurer, ou au manque d'habillage/texture du personnage ? Le reste de la main au repos est bien ».

Mesuré sur commit:f5dd9cb, à la place `REST` :

| | dans le modèle | avant | après |
| --- | --- | --- | --- |
| tour du pouce sur lui-même, contre les doigts | 78° | 37 à 39° | 62 à 66° |
| base du pouce, contre l'axe de la main | 38° | 26° | 35° |
| largeur de sa dernière phalange, celle du majeur étant de 20,1 mm | 20,0 mm | 20,0 mm | 24,8 mm |

La main se rend comme Théo la voit par `npm run -s look:sheet -- --game 0 --ply 1 --tiles 1 --columns 1 --width 900 --height 800 --azimuth 75 --elevation 75 --radius 0.14 --x 0.1 --z 0.36`.

## Fait quand

- [x] un test borne, à chaque place où une main se pose et des deux côtés, le tour du pouce sur lui-même et son écart avec la main ; il échoue sur le code d'avant
- [x] un test veut le pouce plus large d'un cinquième au moins que chacun des doigts ; il échoue sur le modèle d'avant
- [x] la main touche toujours le bois, et les cinq parties entières passent, aucune valeur attendue changée
- [x] 20… Nxe7 de la Toujours verte, que Théo vient d'approuver, garde sa prise : 40,93 degrés au poignet, avant comme après
- [x] la main posée est regardée comme dans la capture de Théo, puis chez les noirs, celle qui tient une pièce et celle sous le menton aussi
