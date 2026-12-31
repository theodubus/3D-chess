<!-- socle: couche=backlog zone=publique -->
# B-0030 — Le balayage de mutation démarre, et mesure les modules des deux joueurs

> statut : ouvert · origine : J-2026-12-31-S · lu : backlog@0eee8cb0

Suggestion 2 de la revue de cap (J-2026-12-31-R), retenue (D-0028). `npx stryker run --dryRunOnly` s'arrête : sous l'instrumentation, « ne fait rien se toucher, réglée à ses bornes » (`src/scene/pieces.test.ts`) dépasse ses 5 secondes. Le premier créneau est mardi 5 janvier à 02 h 23 UTC, et seize modules n'ont pas de plafond.

## Satisfait quand

- [ ] un balayage entier va au bout dans la CI, sous ses 350 minutes
- [ ] les seize modules ont leur plafond
