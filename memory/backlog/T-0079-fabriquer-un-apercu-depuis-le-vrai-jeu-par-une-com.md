<!-- socle: couche=backlog zone=publique -->
# T-0079 — Fabriquer un aperçu depuis le vrai jeu, par une commande

> statut : ouvert · origine : J-2027-01-02-L · besoin : B-0054 · lu : backlog@91526fe2

Une commande du projet prend un fichier de variantes, et rend la page à publier en artefact : le vrai jeu, un bouton par choix, les vues, une partie en boucle sur les coups utiles. Elle la vérifie aussitôt aux formats d'un Pixel 7 et d'un ordinateur : chaque bouton touché, aucune erreur, aucune requête sous une politique stricte. Une variante dit ce qu'elle change du jeu ; elle n'en copie rien.

Chercher d'abord dans ce qui existe : `memory/passation/apercu-salon.patch` a déjà un fichier unique avec ses licences (build.mjs), un volet de choix (panel.ts) et cette vérification (check.mjs). Ne faire que ce que demande T-0080, son premier usage, puis T-0062, le deuxième. Un aperçu reste privé, et ne montre qu'une chose, avec trois variantes au plus (JA-0003).

## Fait quand

- [ ] la commande fabrique la page de T-0080, lint, types et essais compris
- [ ] un essai échoue si un bouton ne change rien, ou si la page demande quelque chose au réseau
- [ ] le skill `regarder-le-rendu` dit comment s'en servir
