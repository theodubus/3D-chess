<!-- socle: couche=decisions zone=publique -->
# ADR-0020 — La main essaie son trajet avec tout le corps, là où les autres seront, et la pièce prise s'écarte de la main elle-même

> statut : acceptée · date : 2026-12-30 · lu : decisions@bbfc429f

## Contexte

La main essayait son trajet avec un seul bras, le dos penché pour lui seul, contre les autres bras là où ils
finiraient (ADR-0018@24a96c0e). Deux relectures ont montré ce que cela laissait passer (J-2026-12-29-CA@e6e84eb3) : un bras qui
rentre traversait la table, la main au menton entrait dans la poitrine, et les doigts dans la pièce visée ou prise.

## Décision

- **Un essai est une posture entière**, au pas où la main y sera : le dos penché pour les deux mains, l'autre main et les bras
  d'en face là où ils en seront alors. Une main qui part en même temps qu'une autre se revoit une fois l'autre lancée.
- **Le tronc et la tête sont des volumes**, lus sur la maille comme le contour des pièces, et menés par leurs os.
- **Un trajet a trois libertés** : passer plus haut, passer plus près ou plus loin de soi, attendre un peu. Il garde la moins
  coûteuse qui ne touche rien, regardée tous les huit millimètres de course.
- **La pièce visée compte aussi**, amincie de deux millimètres, ceux que la pulpe d'un doigt écrase ; lâchée, elle redevient une
  pièce comme les autres.
- **La pièce prise s'écarte de la vraie main.** Pour chaque prise possible, elle cherche autour de la case une place où ni
  l'autre pièce ni les doigts ne la touchent, et part au dernier moment. Celle qu'on prend en passant attend sur sa case.
- **La main au menton est un poing penché**, en avant de la poitrine ; la tête posée dessus ne tourne presque plus.
- **Trois millimètres au plus** contre une chose ou contre soi, zéro entre les deux joueurs : le test des parties entières les
  mesure soixante fois par seconde, coups enchaînés, en lecture comme en direct.

## Conséquences

Chercher coûte plus : une cinquantaine de millièmes de seconde au départ d'un coup sous les tests, et jusqu'à trois dixièmes au
pire. À mesurer dans la page avant que Théo la valide (T-0030@d9d45cf0). La recherche est dans `src/scene/trip.ts`, les volumes
dans `src/scene/trunk.ts`, et `planExit` redevient ce qu'il était : sans joueur assis, rien ne change.
