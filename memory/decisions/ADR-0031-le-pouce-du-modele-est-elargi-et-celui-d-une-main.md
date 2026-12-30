<!-- socle: couche=decisions zone=publique -->
# ADR-0031 — Le pouce du modèle est élargi, et celui d'une main posée se tourne vers les doigts

> statut : acceptée · date : 2026-12-30 · lu : decisions@d39444aa

## Contexte

T-0044@8d8b6ee1 : Théo voit un doigt à la place du pouce de la main posée, et demande si cela vient du personnage, de son réglage ou de son manque d'habillage. Des deux premiers. Élargir seul ou tourner seul n'a pas suffi, regardé côte à côte sous trois angles :

- **le modèle** donne au bout du pouce la largeur du majeur, 20,0 millimètres contre 20,1, et les mêmes segments ; sur de vraies mains, sa dernière articulation est plus large d'un quart environ que celle de l'index, 19,7 contre 15,4 (table de l'article PMC5702813, connue par un résumé de recherche : la page est hors du réseau de la session) ;
- **le réglage** d'ADR-0029@c2af7b34 cambrait le pouce posé vers le haut. Il tournait ainsi sa pulpe vers la table, comme celle des doigts : 38 degrés d'écart, quand le modèle le livre à 78.

## Décision

- **Le pouce posé se cambre vers le dehors**, sa pulpe tournée vers les doigts, et s'écarte de 35 degrés au lieu de 26. Plus ouvert, il passerait le bord de la table là où les mains se reposent.
- **Ses deux phalanges sont élargies dans le modèle**, par `scripts/models/player.ts`, sans s'allonger, et seulement vers le dos de la main et vers l'ongle.
- **Rien ne change vers la paume ni vers la pulpe.** Élargi des deux côtés, le pouce frôlait la pièce voisine à 20… Nxe7, et la main prenait une prise qui cassait le poignet à 60,6 degrés au lieu de 40,9 ; épaissi vers la pulpe, il lui faisait faire un détour à 9… fxe6.
- **La paume descend d'un millimètre** : la racine du pouce, tournée, ne portait plus le bas de la main.

Écarté : peindre des ongles ou une texture. Le pouce se lit sans eux, et habiller les personnages est une autre question, celle du niveau 3. Écarté aussi : grossir l'os par une échelle quand la main se pose ; le pouce changerait de taille à vue.

## Conséquences

Le pouce est plus large partout, en l'air et sous le menton aussi ; les gestes ne changent pas, et la mesure des mouvements ne nomme toujours que 4… Be6. Deux tests de `src/scene/body.test.ts` tiennent le tour et la largeur.

Refaire le modèle demande toujours la même source, et l'empreinte neuve est dans `ASSETS.md`. Pour revenir en arrière : `THUMB` dans `scripts/models/player.ts`, `laidThumb` et les points `laid` de `src/scene/arm.ts`.
