<!-- socle: couche=backlog zone=publique -->
# B-0051 — La page montre une partie de Lichess jouée par un bot

> statut : ouvert · origine : J-2026-12-31-Y · lu : backlog@5e34b8a0 · après : B-0042

Idée de Théo : « pouvoir connecter notre ui avec des partie lichess bot, je sais pas si c'est possible ». À première vue, oui, d'après la documentation lue par une recherche le 31 décembre 2026, rien d'essayé : Lichess publie les coups d'une partie en cours (`/api/stream/game/{id}`), sans compte ; faire jouer un bot demande son jeton, qu'une page publique ne doit pas contenir. À essayer d'abord : si un navigateur a le droit de lire ce flux depuis notre page, et avec quel retard.

## Satisfait quand

- [ ] un essai a dit ce qui est possible depuis la page
- [ ] une partie d'un bot de Lichess se suit en 3D, coup par coup
