<!-- socle: couche=backlog zone=publique -->
# B-0028 — Les essais mènent une partie en direct jusqu'à sa vraie fin

> statut : fait · origine : J-2026-12-30-X · lu : backlog@26898039 · ref : ce commit

Deuxième suggestion de la revue de cap (J-2026-12-30-T), que Théo retient (D-0021). L'essai « une partie entière en direct », `npm run check:game`, passe même quand la partie finit au temps : 16 fois sur 24 dans les douze dernières
exécutions réussies de la CI, après 8 à 33 demi-coups. Aucune n'a mené ses deux parties à une vraie fin : mat, pat ou nulle.

## Satisfait quand

- [x] à chaque exécution de la CI, les deux parties en direct finissent sur l'échiquier, et l'essai échoue si l'une finit au temps
