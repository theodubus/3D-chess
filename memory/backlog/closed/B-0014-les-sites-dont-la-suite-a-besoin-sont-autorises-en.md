<!-- socle: couche=backlog zone=publique -->
# B-0014 — Les sites dont la suite a besoin sont autorisés en une fois, sur le compte d'aujourd'hui

> statut : fait · origine : J-2026-12-29-AJ · lu : backlog@af07fb54 · ref : ce commit

Deuxième suggestion de la revue de cap, retenue par Théo (D-0010@c04c869b). Sur la carte de Claude Code,
il a accepté un environnement « 3D-chess », réservé à ce dépôt, qui autorise `theodubus.github.io`,
`quaternius.com`, `itch.io` et `quaternius.itch.io`. Essayé aussitôt : la page en ligne et les pages
des packs s'ouvrent (HTTP 200). itch.io répond, mais demande une vérification de navigateur, qu'une
session ne contourne pas : B-0015 dit quoi en faire.

Le dépôt du moteur, `theodubus/chess`, se joindra à la session qui prendra la partie en direct.

## Satisfait quand

- [x] une session du projet ouvre la page en ligne et une page de quaternius.com
