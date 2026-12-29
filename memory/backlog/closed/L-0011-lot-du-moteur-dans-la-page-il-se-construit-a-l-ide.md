<!-- socle: couche=backlog zone=publique -->
# L-0011 — Lot du moteur dans la page : il se construit à l'identique, et répond

> statut : fait · origine : J-2026-12-29-BD · lu : backlog@4b073a78 · après : T-0020, T-0021 · utilisation-début : 9 % @ 2026-12-30T00:30:00Z, 30 % @ 2027-01-03T20:00:00Z · ref : J-2026-12-29-BL · utilisation-fin : 45 % @ 2026-12-30T00:30:00Z, 35 % @ 2027-01-03T20:00:00Z

Ce qui touche au moteur et à la CI, avant toute partie : d'où viennent les modules, et la preuve qu'ils répondent
dans une page comme le binaire (B-0003@fce29415). Rien ne change encore pour qui regarde la page.

## Revues

### Passe 1 — 2026-12-29

Commits : ea6fa0d..638f71f
- Bloquant : un Worker du moteur à fils qui ne démarre pas laisse la connexion en attente sans fin
- Ouvre : rien
