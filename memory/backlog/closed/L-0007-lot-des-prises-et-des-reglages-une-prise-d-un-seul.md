<!-- socle: couche=backlog zone=publique -->
# L-0007 — Lot des prises et des réglages : une prise d'un seul mouvement, et un geste que Théo règle lui-même

> statut : fait · origine : J-2026-12-29-AJ · après : T-0012, T-0013 · lu : backlog@af07fb54 · utilisation-début : 14 % @ 2026-12-29T19:30:00Z, 19 % @ 2027-01-03T20:00:00Z · ref : ce commit · utilisation-fin : 69 % @ 2026-12-29T19:30:00Z, 26 % @ 2027-01-03T20:00:00Z

Les deux tâches changent le même geste, dans `src/scene/pieces.ts` et `src/scene/carry.ts`, et ses
tests. T-0012 d'abord, que Théo a vue ; T-0013 ensuite, qui rend réglable le geste une fois fixé. Le
lot clos, une entrée lui redemande de juger les prises, dernière case de B-0002.

## Revues

### Passe 1 — 2026-12-29

Commits : 4974e1d..2505def
- Bloquant : dans une prise sur cinq, la pièce prise passait visiblement devant celle qui prend
- Ouvre : rien
