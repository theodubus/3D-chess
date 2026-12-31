<!-- socle: couche=backlog zone=publique -->
# T-0048 — Le corps aide la main : le dos, le buste et la bascule de la main redressent un poignet qui se casserait

> statut : ouvert · origine : J-2026-12-31-K · besoin : B-0004 · lu : backlog@8ce20f01

La recherche d'une prise ne joue aujourd'hui que sur la main et quatre hauteurs du coude. Quand la meilleure casse encore le poignet, ou frôle ses voisines, elle essaie aussi : le dos penché un peu plus, le buste tourné, la main basculée vers le pouce ou vers le petit doigt, et des coudes plus fins. Idée de Théo (J-2026-12-31-K). **L'aperçu attend son accord avant tout code au propre** (C-0002@951db37f).

**L'aperçu** : `memory/passation/poignets-et-rythme.patch`, sur commit:99b28c7, dans une copie jetable avec son propre `node_modules`. Il porte aussi T-0049, et les mesures : `node probe/run.mjs ./wrist.ts all 24` donne le pire poignet de chaque pièce portée, `./profile.ts` sa vitesse, `./pace.ts` le rythme de chaque prise, `./explore.ts` ce que chaque mouvement du corps permettrait.

Mesuré sur les 236 pièces portées des cinq parties : le pire poignet passe de 59 à 41 degrés, 9… fxe6 de 59 à 36, 21. Nxg7+ de 51 à 32, 20… Nxe7 de 52 à 27. Quinze pièces seulement cherchent ainsi ; les autres gardent la recherche d'aujourd'hui. Les cinq parties se jouent sans que rien ne se traverse, et la mesure des mouvements ne nomme que 4… Be6.

**À régler au propre** :

- Le temps de recherche. Élargie, elle ajoute de 0,15 à 1,4 seconde de calcul sur la machine de la session, le pire à 9… fxe6, déjà le plus lent (B-0024). Un test borne ses essais à 2 500 ; l'aperçu en fait 13 966, seul test qui échoue. Il ne change pas : c'est la recherche qui doit s'y tenir.
- Le seuil : 42 degrés, la constante `FIRM` d'aujourd'hui. À 36, le pire tombait à 37 degrés, mais 10… Nf6 de l'Immortelle balançait la tête.
- Le buste tourné est un champ de plus dans une posture de main ; le dos penché passe par `lean`, qui existe.

## Fait quand

- [ ] Théo a approuvé l'aperçu
- [ ] sur les cinq parties, aucun poignet qui tient une pièce ne passe 45 degrés ; un test le tient, et il échoue sur le commit parent
- [ ] les parties entières et la mesure des mouvements passent, aucune valeur attendue changée, la borne des essais comprise
- [ ] processeur ralenti quatre fois, l'attente par demi-coup n'est pas plus longue qu'avant
