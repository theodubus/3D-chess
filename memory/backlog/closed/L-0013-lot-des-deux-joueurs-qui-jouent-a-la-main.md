<!-- socle: couche=backlog zone=publique -->
# L-0013 — Lot des deux joueurs qui jouent à la main

> statut : fait · origine : J-2026-12-29-BX · lu : backlog@942f7c95 · après : T-0027, T-0028 · utilisation-début : 1 % @ 2026-12-30T02:50:00Z, 36 % @ 2027-01-04T14:00:00Z · ref : J-2026-12-30-H · utilisation-fin : 36 % @ 2026-12-30T06:10:00Z, 44 % @ 2027-01-03T20:00:00Z

Tout ce qui fait bouger un corps : le modèle, son squelette, la main qui va à la pièce et ce qu'elle évite. À la fin, la page
en ligne montre deux joueurs qui jouent une partie, et Théo la voit avant que les petits gestes commencent.

## Revues

### Passe 1 — 2026-12-29

Commits : 43a2e92..816d6f8
- Bloquant : la pendule du direct ne se lit plus dans la vue « Près », prise maintenant de côté
- Bloquant : la pièce visée et la pièce prise ne comptent ni pour le chemin de la main ni pour le test ; des doigts y entrent de 8,7 mm
- Bloquant : aucun test ne dit que les vues montrent les deux joueurs, et « Près » leur coupe la tête sur un téléphone (T-0027)
- Ouvre : rien

### Passe 2 — 2026-12-30

Commits : efe9415..2690abe
- Bloquant : la main gauche posée à côté de l'échiquier n'est pas écartée quand le dos se penche à 28 ou 30 degrés ; son avant-bras entre de 23 mm dans la table
- Ouvre : T-0031
