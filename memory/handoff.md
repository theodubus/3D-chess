<!-- socle: couche=passation zone=publique -->
# Passation

> écrite : 2026-12-29T15:58:00Z · branche : claude/gracious-brahmagupta-b9zcmd · chaîne : 1
> départ : 2026-12-29T15:59:00Z · utilisation : 36 % @ 2026-12-29T19:30:00Z, 22 % @ 2027-01-03T20:00:00Z · coût : 15 % (L-0004), 3 % (L-0006) · plafond-semaine : 85 %

Ce qui attend : le lot L-0007, dont les deux tâches sont faites mais pas relues, rangées en correctifs. Aussitôt après le retrait de la passation : appliquer passation/0001-T-0012.patch, puis 0002-T-0013.patch, puis 0003-journal.patch avec git am, un par commande, sans rien refaire, et retirer le dossier passation dans le commit suivant. L'état d'avant les correctifs dit à tort ces tâches ouvertes. Lire alors la dernière entrée du journal, qui liste les trous des tests. Restent : compléter les tests de planExit et mesurer la mutation (carry, pieces, page, settings-panel, settings), la revue par un relecteur sans contexte, avec --base 4974e1d, la clôture et la pull request ; aucune n'est ouverte. Ensuite seulement, redonner la page à juger à Théo et lui redemander si la dame prise peut revenir en jeu à la promotion.
