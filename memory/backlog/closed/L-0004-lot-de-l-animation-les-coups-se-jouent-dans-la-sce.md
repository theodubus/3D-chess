<!-- socle: couche=backlog zone=publique -->
# L-0004 — Lot de l'animation : les coups se jouent dans la scène, et la page les commande

> statut : fait · origine : J-2026-12-29-T · après : T-0006, T-0007 · lu : backlog@32571017 · utilisation-début : 46 % @ 2026-12-29T14:40:00Z, 29 % @ 2027-01-04T02:00:00Z · ref : J-2026-12-29-X · utilisation-fin : 61 % @ 2026-12-29T14:40:00Z, 31 % @ 2027-01-04T02:00:00Z

T-0006 fait jouer les gestes par la scène, T-0007 les commande depuis la page : l'une ne se
regarde pas sans l'autre, et elles se partagent `src/main.ts` et l'avancée par pas fixes. T-0006
d'abord. Le cadre de départ de la caméra, lui, attend D-0005 et reste à T-0009.

## Revues

### Passe 1 — 2026-12-29

Commits : 4bd4de1..d7f0293
- Bloquant : une parenthèse jamais fermée dans un PGN annoté faisait accuser les commentaires d'avant, pas elle.
- Ouvre : rien
