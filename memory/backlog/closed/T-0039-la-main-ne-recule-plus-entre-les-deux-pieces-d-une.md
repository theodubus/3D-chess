<!-- socle: couche=backlog zone=publique -->
# T-0039 — La main ne recule plus entre les deux pièces d'une prise

> statut : fait · origine : J-2026-12-30-X · besoin : B-0004 · lu : backlog@26898039 · ref : ce commit

Théo, à 4. fxg7 de la partie des coups spéciaux : « il n'avance et recule plus tout son corps mais il le fait avec son bras : il avance le bras avec le pion (pour prendre), le pion pris est poussé vers l'avant,
puis recule le bras (???), puis réavance le bras pour prendre la pièce prise dans sa main et la poser sur le côté ».

Mesuré sur 370e046, au poignet de la main qui joue : une fois son pion lâché, la main recule de 52 millimètres et monte de 36, puis réavance de 77, en 0,4 seconde. C'est le détour que le dos suivait avant ADR-0026@50eedd80 : le
coude l'absorbe, donc il se voit au bras. Sur 47 prises mesurées des cinq parties, trois font ainsi un recul puis une avance de plus d'un centimètre : 4. fxg7, 16… Nxb8 de l'Opéra (71 puis 18) et 20. Rxe7+ de la Toujours verte (11 puis
133). Dans les autres, la main va d'un trait vers la pièce prise. Le côté n'a pas été mesuré. mesures-des-mains.patch, gardé dans l’historique de git refait ces mesures.

Le détour vient du trajet choisi dans `src/scene/trip.ts`, lancé par `seek` de `src/scene/seat.ts` : la main contourne la pièce qu'elle vient de poser. ADR-0026@50eedd80 a déjà écarté de monter au lieu de reculer, à 4. fxg7 : la main
toucherait les pions voisins. Restent à essayer, au choix de l'agent : pousser la pièce prise là où la main passera sans reculer ; changer la prise de l'une ou de l'autre ; ne poser son pion qu'en saisissant déjà l'autre du bout des doigts ;
emporter d'abord la pièce prise. Cette dernière voie changerait la liste `TAKEN_FIRST` de `src/scene/seated-more-games.test.ts`, une valeur attendue : elle demande d'abord l'accord de Théo.

## Fait quand

- [x] un test compte, à chaque prise des cinq parties, les allers et retours de la main entre les deux pièces, avec une limite écrite et justifiée ; 4. fxg7, 16… Nxb8 et 20. Rxe7+ n'en font plus, et il échoue sur le code d'avant
- [x] les parties entières passent toujours : rien ne se traverse, et la tête, le poignet et la pièce prise tiennent leurs limites
- [x] les trois prises sont regardées en planche, de côté et d'en haut, avant et après
