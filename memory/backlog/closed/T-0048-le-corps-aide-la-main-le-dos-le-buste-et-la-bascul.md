<!-- socle: couche=backlog zone=publique -->
# T-0048 — Le corps aide la main : le dos, le buste et la bascule de la main redressent un poignet qui se casserait

> statut : fait · origine : J-2026-12-31-K · besoin : B-0004 · lu : backlog@8ce20f01 · ref : ce commit

La recherche d'une prise ne joue aujourd'hui que sur la main et quatre hauteurs du coude. Quand la meilleure casse encore le poignet, ou frôle ses voisines, elle essaie aussi : le dos penché un peu plus, le buste tourné, la main basculée vers le pouce ou vers le petit doigt, et des coudes plus fins. Idée de Théo (J-2026-12-31-K). **L'aperçu est approuvé** (C-0002@951db37f, D-0025), avec un retour : à 20… Nxe7, l'ancien geste.

**L'aperçu** : `git show 538898d:memory/passation/poignets-et-rythme.patch`, sur commit:99b28c7, dans une copie jetable avec son propre `node_modules`. Il porte aussi T-0049, et les mesures : `node probe/run.mjs ./wrist.ts all 24` donne le pire poignet de chaque pièce portée, `./profile.ts` sa vitesse, `./pace.ts` le rythme de chaque prise, `./explore.ts` ce que chaque mouvement du corps permettrait.

Mesuré sur les 236 pièces portées des cinq parties : 9… fxe6 passe de 59 à 36 degrés, 21. Nxg7+ de 51 à 32. Le pire est maintenant 20… Nxe7, à 48, que Théo préfère ainsi ; tous les autres sont à 41 ou moins. Huit pièces seulement cherchent avec le corps. Les cinq parties se jouent sans que rien ne se traverse, et la mesure des mouvements ne nomme que 4… Be6.

**Les trois règles qui gardent les gestes approuvés**, dans `src/scene/hold.ts` du correctif, avec les gestes qui les ont dictées :

- Le corps n'aide que si le poignet de la prise ordinaire passe 42 degrés (`WIDEN`), ou si la main frôle ses voisines de plus de vingt millimètres en tout (`LOOSE`). À quatre millimètres, deux Bc5 faisaient un détour.
- Pour **saisir** une pièce, jamais le coude plus haut ni la main plus tournée que dans une prise ordinaire (`TAKING`) : c'est ce que Théo a refusé à 20… Nxe7, où le coude montait quatre centimètres au-dessus de l'épaule et la main tournait de quatre-vingts degrés. Pour poser, le coude peut monter un peu plus : 9… fxe6 en a besoin.
- Si le corps ne redresse pas un poignet cassé d'au moins huit degrés (`GAIN`), la prise ordinaire reste. C'est ce qui rend l'ancien geste à 20… Nxe7.

**À régler au propre** :

- Le temps de recherche. Élargie, elle ajoute de 0,15 à 1,4 seconde de calcul sur la machine de la session, le pire à 9… fxe6, déjà le plus lent (B-0024). Un test borne ses essais à 2 500 ; l'aperçu en fait 12 670, seul test qui échoue. Il ne change pas : c'est la recherche qui doit s'y tenir.
- Le seuil de 42 degrés est la constante `FIRM` d'aujourd'hui : une seule suffit. À 36, 10… Nf6 de l'Immortelle balançait la tête.
- Le buste tourné est un champ de plus dans une posture de main ; le dos penché passe par `lean`, qui existe.

## Fait quand

- [x] Théo a approuvé l'aperçu (D-0025)
- [x] sur les cinq parties, aucun poignet qui tient une pièce ne passe 45 degrés, sauf à 20… Nxe7, où le geste est celui d'avant ; un test le tient, et il échoue sur le commit parent
- [x] aucune pièce ne se saisit le coude plus haut que dans une prise ordinaire ; un test le tient
- [x] les parties entières et la mesure des mouvements passent, aucune valeur attendue changée, la borne des essais comprise
- [x] processeur ralenti quatre fois, l'attente par demi-coup n'est pas plus longue qu'avant
