<!-- socle: couche=backlog zone=publique -->
# B-0024 — La main cherche plus longtemps avant certains coups sur un processeur lent

> statut : ouvert · origine : J-2026-12-30-Q · lu : backlog@bd40856e · réserve : l'écart est réduit de moitié depuis L-0021 et Théo n'en a pas parlé ; à ranger dans le jalon du niveau 3 à son ouverture, ou à écarter s'il ne le gêne pas · trié : L-0021

Relevé par la relecture du lot L-0015, page construite, processeur ralenti quatre fois. En simulant la boucle de la page sur les cinq parties, l'attente par
demi-coup passe de 0,38 à 0,54 seconde en moyenne, et 28 demi-coups sur 187 attendent plus d'une seconde, contre 9 avant. Le pire, 9… fxe6 de Deep Blue, dure 8,0
secondes au lieu de 3,7 : 300 millièmes de seconde de calcul pour trouver la prise, puis autant pour trouver par où y aller, parce que la prise se choisit sans regarder
si la main l'atteint facilement. À vitesse normale, la partie entière dure autant qu'avant, et aucune image ne s'arrête.

Où regarder : `TRIES` et `ROUNDS` dans `src/scene/hold.ts`, puis `seek` dans `src/scene/seat.ts`, où le trajet se cherche après la prise.

Remesuré après L-0021 (J-2026-12-31-M) : 0,27 seconde par demi-coup en moyenne, contre 0,18 avec le code d'avant L-0015, par la même mesure ; le pire, 1,8 à 1,9 seconde.

## Satisfait quand

- [ ] processeur ralenti quatre fois, l'attente par demi-coup est revenue à ce qu'elle était avant L-0015, ou Théo dit qu'elle ne le gêne pas
