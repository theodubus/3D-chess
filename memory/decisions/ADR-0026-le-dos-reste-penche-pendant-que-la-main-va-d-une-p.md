<!-- socle: couche=decisions zone=publique -->
# ADR-0026 — Le dos reste penché pendant que la main va d'une pièce à l'autre, et la main posée repose sur le bas de sa paume

> statut : acceptée · date : 2026-12-30 · lu : decisions@036c8c63

## Contexte

T-0035@4f0d7e15 : à 4. fxg7, Théo voit le personnage se balancer d'avant en arrière pendant la prise. Le dos ne fait que suivre la main (ADR-0017@80c41510) : quand elle
recule de cinq centimètres pour contourner le pion qu'elle vient de poser et reprendre l'autre, il se redresse de huit degrés, puis se penche de onze, en 0,4 seconde.

T-0036@77fc921c : il voit la main au repos ne toucher la table que du bout des doigts. Le poignet y était six centimètres et demi au-dessus du bois, et le point le plus bas de la paume, seize millimètres.

## Décision

- **D'une pièce à l'autre, le dos va tout droit d'une inclinaison à l'autre.** Une posture de main dit de combien il reste penché au moins, `lean`, dans `src/scene/arm.ts` ; elle ne
  sert qu'aux trajets entre deux pièces. Le coude absorbe le détour de la main. L'aller et le retour d'un coup ne changent pas : là, le dos suit la main, comme avant.
- **Une main posée repose sur le bas de sa paume et sur ses cinq doigts**, le creux sept millimètres au-dessus du bois. Le poignet descend de près de deux centimètres, à toutes les places
  où une main se pose, qui partagent cette forme. Elle penche de trois degrés vers le petit doigt : à plat, la racine du pouce descendait plus bas que la paume, au-delà du bord de la table, et ne touchait rien. La main
  qui se retire devant l'autre joueur (`RETREAT`) s'appuie au bord de la table, le pouce dans le vide : avancée ou écartée, elle heurterait la tour d'un roque ou les pièces sorties. La main fermée sous le menton garde son point à elle, `PINCH.fist` : rien n'y change.
- **Un test compte les allers de la tête vers l'échiquier**, à chaque coup des parties entières : un, plus un chaque fois que la main revient après avoir posé une pièce sur la table. Un trajet compte à partir de
  vingt-cinq millimètres, plus que n'en fait une respiration.

Écarté : choisir un détour qui monte au lieu de reculer. À coût égal, l'essai n'en trouve aucun à 4. fxg7 : la main toucherait les pions voisins.

## Conséquences

À 4. fxg7, le buste n'avance plus que de deux centimètres entre les deux pions, sans reculer ; le coude y descend de trois. Pour le défaire : ne plus donner `lean` dans `seek`, de
`src/scene/seat.ts`, et remettre les hauteurs de `PINCH.flat` et des doigts `laid`, de `src/scene/arm.ts`.
