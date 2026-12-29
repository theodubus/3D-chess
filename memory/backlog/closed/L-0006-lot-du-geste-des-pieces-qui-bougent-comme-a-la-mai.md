<!-- socle: couche=backlog zone=publique -->
# L-0006 — Lot du geste : des pièces qui bougent comme à la main, et des prises qui restent sur la table

> statut : fait · origine : J-2026-12-29-AD · lu : backlog@d33864f5 · après : T-0010, T-0011 · utilisation-début : 16 % @ 2026-12-29T14:30:00Z, 15 % @ 2027-01-03T20:00:00Z · ref : ce commit · utilisation-fin : 4 % @ 2026-12-29T19:30:00Z, 18 % @ 2027-01-03T20:00:00Z

Les deux tâches nées du jugement de Théo sur la page : elles changent le même geste, dans
`src/scene/pieces.ts` et `src/scene/carry.ts`, et les mêmes tests. T-0010 d'abord, que T-0011
reprend pour porter une pièce prise. Théo a validé le geste et les huit tests
à changer (D-0009@c313a7d5). Le lot clos, une entrée
lui redemande de juger la page, dernière case de B-0002.

## Revues

### Passe 1 — 2026-12-29

Commits : 714f6f9..551d444
- Bloquant : des lignes nouvelles que les tests ne voyaient pas casser, trois modules passant leur plafond de mutation ; aucun test ne sautait dans une partie où une place de la table est vide.
- Ouvre : rien
