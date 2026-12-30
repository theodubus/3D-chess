<!-- socle: couche=decisions zone=publique -->
# ADR-0027 — La partie en direct se met en pause d'elle-même quand la page est cachée, et repart au retour

> statut : acceptée · date : 2026-12-30 · lu : decisions@036c8c63

## Contexte

T-0038@e24d3c42 : Théo quitte l'onglet, et à son retour les blancs ont perdu au temps. Le navigateur ne demande plus d'images à une page cachée, donc plus aucun geste n'avance ; mais une réflexion se
compte au temps vrai, page cachée comprise (ADR-0015@7d80b955), et le coup trouvé attend une image pour se jouer.

## Décision

- **Page cachée, la partie en direct se met en pause**, pendule comprise : un autre onglet, une fenêtre réduite, un téléphone en veille. C'est ce que le navigateur dit par `visibilitychange`. Une fenêtre seulement
  à côté d'une autre reste visible, et la partie continue.
- **Au retour, elle repart d'elle-même**, là où elle en était. Mise en pause avant de partir, elle y reste.
- Le moteur finit de réfléchir ; son coup se joue au retour. S'il finit d'arriver page cachée, la partie attend de même.
- **La lecture d'une partie n'a rien à faire** : elle n'avance que par les images, donc s'arrête et repart seule. Un test le tient.

## Conséquences

Remplace, dans ADR-0015@7d80b955, « page cachée comprise » : une réflexion se compte toujours au temps vrai, mais une page cachée l'arrête. On ne peut plus laisser une partie se jouer dans un onglet caché et la retrouver finie ;
comme les gestes ne s'y jouaient pas, c'était déjà le cas. Pour le défaire : retirer `heedAbsence`, dans `src/ui/page.ts`.
