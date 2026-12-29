<!-- socle: couche=decisions zone=publique -->
# ADR-0015 — La partie en direct a un seul moteur pour les deux camps, une pendule au temps vrai, et la pièce en l'air se pose toujours

> statut : acceptée · date : 2026-12-29 · lu : decisions@20b242fd

## Contexte

T-0022@5ceec6be demande un meneur propre au direct, avec les trois verbes de la scène (ADR-0004@2c8e45b9), et laisse deux
choix : comment se compte le temps, un geste gardant ses pas fixes (ADR-0003@9411f757) ; et un moteur pour les deux
camps, ou deux. La pendule peut s'arrêter ou tourner pendant un geste, arrêtée par défaut (F-0008@495a6805).

## Décision

- **Une réflexion se compte au temps vrai**, relevé quand on demande le coup, puis quand il arrive : le moteur mesure la
  sienne ainsi, page cachée comprise. **Un geste se compte au temps que la page lui fait passer** : cachée, elle n'anime
  rien, et la pendule attend la pièce au lieu de faire perdre celui qui la porte.
- La pendule est celle du moteur, `GameClock.ts` (ADR-0013@c66d8c6d), à qui le meneur donne cette heure. Elle passe à
  l'autre, l'incrément ajouté, quand la pièce est posée, comme un joueur appuie dessus après son coup. Si elle tourne
  pendant les gestes, c'est celle de qui joue. La vitesse des gestes ne la presse pas.
- Le coup qui finit la partie arrête la pendule dès qu'il est trouvé : on ne perd pas au temps en posant un mat.
- Un temps écoulé perd, sauf contre un roi seul, où la partie est nulle. La règle complète, « aucun mat possible », demande
  une recherche que chess.js n'offre pas.
- **Un seul moteur joue les deux camps** : moitié moins de mémoire sur un téléphone, et personne à faire taire pendant que
  l'autre réfléchit. Le meneur ne connaît que « cherche un coup dans cette position » : en donner deux, ou un
  autre moteur, ne change que ce qui répond.
- Une fin venue pendant un geste, chute ou arrêt, laisse la pièce aller jusqu'à sa case : le coup compte, et la scène reste
  égale à chess.js. La pause, elle, l'arrête en l'air ; un coup trouvé entre-temps attend la reprise.
- Un coup part dès que le précédent est posé et que le moteur répond, sans temps mort ajouté.

## Conséquences

Le même moteur garde en mémoire ce qu'il a cherché pour l'autre camp : il joue contre lui-même en sachant ce qu'il pense.
Pour un spectacle, c'est sans importance ; pour comparer deux moteurs, il en faudrait deux. À une cadence très courte sans
incrément, la pendule qui tourne pendant les gestes fait tomber les deux joueurs : chaque geste prend une demi-seconde
ou plus. La partie jouée est une `Game` : la lecture sait la rejouer.
