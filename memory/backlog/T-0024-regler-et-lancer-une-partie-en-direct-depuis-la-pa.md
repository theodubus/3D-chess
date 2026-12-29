<!-- socle: couche=backlog zone=publique -->
# T-0024 — Régler et lancer une partie en direct depuis la page

> statut : ouvert · origine : J-2026-12-29-BD · besoin : B-0003 · lu : backlog@4b073a78 · après : T-0021, T-0022, T-0023

Dans la page, à côté de « Autre partie » : lancer une partie en direct, avec sa cadence et ce que fait la pendule
pendant un geste, réglés avant. Pendant la partie : la pause, la vitesse des gestes, l'arrêt. À la fin, le résultat
et sa raison. Le premier lancement télécharge 7 Mo : la page le dit, avec sa progression, et dit aussi un échec.
Sans module, le choix n'est pas proposé.

À décider : ce que deviennent « coup précédent » et « coup suivant » pendant le direct, et si la partie finie se
rejoue comme un PGN (conseillé : la lecture sait déjà le faire).

Vu par la revue de L-0011 : la page de développement répond à un module absent par `index.html`, avec le code 200. L'échec y
est alors une erreur de compilation, pas « n'a pas pu être téléchargé » ; GitHub Pages, lui, répond 404.

## Fait quand

- [ ] la cadence et le comportement de la pendule se choisissent avant la partie, et des tests de la page les suivent jusqu'au meneur
- [ ] le chargement, l'échec, l'arrêt et le résultat s'affichent, chacun testé
- [ ] l'agent a regardé la page sur un téléphone et sur un ordinateur, avant, pendant et après une partie
