<!-- socle: couche=backlog zone=publique -->
# B-0004 — Deux personnages assis jouent la partie à la main

> statut : ouvert · origine : J-2026-12-29-B · lu : backlog@e3b0c442 · après : B-0003, B-0005

D'abord les deux personnages assis et au repos, qui respirent et regardent le plateau ;
puis le bras qui va chercher la pièce, qui suit la main. Les critères de fin se fixent
avec Théo, sur ce qu'il aura vu. Le son (pièce posée, pendule) se décide à ce niveau.

## Ce que l'essai a appris (B-0015, J-2026-12-29-AX à AZ)

Le code de l'essai est sur la branche `proto/personnage-assis` (commit:e80d462), à reprendre, pas à fusionner.

- **Le bras** : deux os pliés par calcul direct, sans tremblement. L'échiquier entier s'atteint si le dos se
  penche, jusqu'à 52 degrés en a8. Le bout des files de pièces prises, à gauche de l'adversaire, non : y
  aller chercher une dame promue demandera de les ranger autrement.
- **Les coudes** : ils partent derrière le dos dès que la main attend près du buste. Les avant-bras se
  posent de part et d'autre de l'échiquier, la main droite au-delà des pièces prises (J-2026-12-29-BC).
- **Les prises** : une seule main suffit si elle mène la pièce qui prend, écarte l'autre du bout des doigts,
  puis repart avec elle. Le trajet d'ADR-0008@eefb40cc est à changer pour cela.
- **La durée** : aller chercher et revenir allonge la partie de moitié. Laisser l'autre joueur commencer
  pendant que la main revient en regagnerait une part ; pas essayé.
- **Le poids** : un modèle réduit à sa maille, son squelette et une pose fait 278 Ko, au lieu de 6,7 Mo.
- **Les modèles** : l'auteur dépose une partie de ses packs sur opengameart.org, que le réseau autorise
  maintenant. Le mannequin de l'Universal Animation Library, CC0, licence lue, a un squelette
  humanoïde que les Universal Base Characters, avec visage et cheveux, devraient partager : pas vérifié.
  Ceux-là restent derrière la vérification d'itch.io, et Théo aurait à les télécharger. L'Animated
  Characters Pack a des personnages habillés, CC0 selon sa page ; leurs mains restent à regarder.

## Ce que Théo a tranché (D-0013)

Le corps est celui de Quaternius, sans visage pour l'instant. Les petits gestes, comme une main au menton
pour réfléchir, viennent ici, une fois que les deux joueurs jouent : pas avant.

## Satisfait quand

- [ ] les critères de fin sont fixés avec Théo, et remplacent cette ligne
- [ ] Théo a validé le lien
