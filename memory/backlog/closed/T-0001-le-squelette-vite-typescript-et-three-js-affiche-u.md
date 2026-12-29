<!-- socle: couche=backlog zone=publique -->
# T-0001 — Le squelette Vite, TypeScript et three.js affiche une scène

> statut : fait · origine : J-2026-12-29-F · besoin : B-0001 · lu : backlog@21b30624 · ref : J-2026-12-29-H

Le projet qui se construit : dépendances verrouillées, une page qui montre une scène 3D
minimale (une table éclairée suffit), et ses premiers tests. Les outils que lance
l'adaptateur du socle, vitest et Stryker, sont installés et configurés avec lui.

## Fait quand

- [x] `npm ci`, la construction et `npx vitest run` passent depuis un clone neuf
- [x] un test vérifie ce que contient la scène, sans navigateur
- [x] une capture de la page construite, prise par Playwright et regardée, montre la scène
- [x] le texte de la licence AGPL-3.0-or-later est à la racine
- [x] `AGENTS.md` donne la structure et les commandes
