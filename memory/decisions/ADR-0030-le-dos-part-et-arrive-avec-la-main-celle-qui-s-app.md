<!-- socle: couche=decisions zone=publique -->
# ADR-0030 — Le dos part et arrive avec la main, celle qui s'appuie se pose loin devant, et le poignet ne fait pas de boucle

> statut : acceptée · date : 2026-12-30 · lu : decisions@187029cd

## Contexte

T-0042@9ba4bf34 : la commande de mesure nommait encore 76 constats, sur 182 demi-coups. Regardés en planche, ils ont peu de causes.

- **Le dos ne faisait que suivre la main** (ADR-0017@80c41510) : droit tant que le bras suffisait, il se penchait ensuite de trente degrés en trois dixièmes de seconde. La tête partait à plus d'un mètre par
  seconde. Entre deux pièces, ou en quittant le menton, il se redressait pour se repencher.
- **Le joueur quittait sa chaise trop tard et trop vite** : la tête descendait de quatre centimètres avec le dos, puis remontait de près de trois avec les hanches.
- **La main qui s'appuie était trop près du corps** : penché au-dessus d'elle, le coude passait plus haut que l'épaule, et le poignet se cassait jusqu'à 74 degrés.
- **La main tournait sans compter la place** : à 9… fxe6, de cinquante degrés pour avancer un pion d'une case, et le poignet faisait une boucle de huit centimètres (ADR-0024@ff92009f).

## Décision

- **Le dos part et arrive avec la main.** Chaque trajet, à vide ou avec une pièce, mène le dos d'une inclinaison à l'autre sur toute sa durée ; il se penche encore plus si le bras le demande. C'était déjà la règle entre deux
  pièces (ADR-0026@50eedd80), et cela le devient partout. Déjà penché, il ne se redresse pas pour prendre une pièce qu'il doit poser plus loin. Un trajet qui penche le dos dure un peu plus : un dixième de seconde pour vingt degrés.
- **Les hanches se lèvent entre 14 et 60 degrés**, au lieu de 22 et 50, d'autant qu'avant : la tête descend de cinq centimètres du repos au plus loin, et ne remonte jamais.
- **La main qui s'appuie se pose à côté de l'échiquier**, douze centimètres plus loin devant ; la droite, qui ne sert qu'aux promotions, au-delà des pièces prises.
- **Une tenue coûte ce que le poignet ajoute au chemin de la pièce.** Quatre prises se gardent à chaque bout au lieu de trois, et jamais deux fois la même main, le coude plus haut : on en trouve ainsi deux qui se ressemblent.
- **Une main vide qui joue monte encore plus volontiers qu'elle ne s'écarte** : l'écart compte trois fois sa longueur au lieu de deux (ADR-0028@f0556930).
- **La mesure ne compte que ce qui se voit comme un défaut.** Un balancement repart aussitôt : se pencher, revenir, puis se pencher au coup suivant n'en est pas un. Le détour de l'autre main est ce qu'elle perd à s'éloigner de là où elle va : un
  arc n'en est pas un, un demi-tour si. Celui d'une main qui tient une pièce est ce qu'elle ajoute au chemin de la pièce, puisque la tour du roque contourne son roi exprès (ADR-0010@87aa2bfd). Une main qui rentre finit son geste. Aucune limite n'a bougé.
- **Les parties entières tiennent toutes les limites de la mesure**, en lecture et en direct, sauf le détour de l'autre main.

Écartés : baisser le coude de la main qui s'appuie sans la déplacer, la table l'arrête ; rendre la rotation de la main plus coûteuse partout, un test exige qu'elle tourne quand rien ne gêne, et sur un long trajet cela ne se voit pas.

## Conséquences

Au pire des cinq parties, la tête va à 60 centimètres par seconde au lieu de 117, le poignet qui tient une pièce ajoute 13 millimètres à son chemin au lieu de 82, et aucun bras posé ne garde le coude levé. Chercher demande onze pour cent d'essais de
moins en tout, et une partie dure une demi-seconde de plus. Restent les mains qui font demi-tour pour laisser passer le joueur d'en face (ADR-0029@c2af7b34) : la mesure en nomme une.

Pour revenir en arrière : `RISE` dans `src/scene/body.ts`, `SUPPORT` et `leaned` dans `src/scene/seat.ts`, `PACE.perDegree` et `ASIDE_COST` dans `src/scene/trip.ts`, `COST.loop` et `KEPT` dans `src/scene/hold.ts`.
