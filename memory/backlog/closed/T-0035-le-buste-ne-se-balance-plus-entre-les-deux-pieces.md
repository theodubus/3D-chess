<!-- socle: couche=backlog zone=publique -->
# T-0035 — Le buste ne se balance plus entre les deux pièces d'une prise

> statut : fait · origine : J-2026-12-30-S · besoin : B-0004 · lu : backlog@3796c6fe · ref : J-2026-12-30-U

Théo, à 4. fxg7 de la partie des coups spéciaux : « le personnage blanc se balance très rapidement avant arrière avant pendant la prise sans raison (et ne le fait pas pour la prise juste après) ».

Mesuré : une fois son pion posé, pendant que la main va reprendre l'autre, la tête recule de 45 millimètres puis avance de 60, en moins d'une demi-seconde. Avant L-0015, elle ne faisait qu'un aller. Le
dos suit la main (`leanFor`, dans `src/scene/body.ts`), et ce petit trajet, choisi dans `src/scene/trip.ts`, passe plus haut et plus près de soi pour contourner la pièce posée ; la prise qui repart peut
aussi être très différente de celle qui vient de poser (`src/scene/hold.ts`). La mesure : la place de l'os de la tête, vers l'échiquier, toutes les douze images du jeu.

## Fait quand

- [x] un test compte les allers et retours de la tête à chaque coup des cinq parties, avec une limite écrite et justifiée, et 4. fxg7 n'en fait pas ; il échoue sur le code d'avant
- [x] les parties entières passent toujours : rien ne se traverse, le poignet et la pièce prise tiennent leurs limites
- [x] 4. fxg7 est regardé en planche, de côté, avant et après
