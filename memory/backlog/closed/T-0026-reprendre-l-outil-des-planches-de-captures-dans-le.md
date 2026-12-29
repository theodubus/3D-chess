<!-- socle: couche=backlog zone=publique -->
# T-0026 — Reprendre l'outil des planches de captures dans le projet, avec son mode d'emploi en skill

> statut : fait · origine : J-2026-12-29-BH · besoin : B-0020 · lu : backlog@7489dc32 · ref : J-2026-12-29-BN

À reprendre de la branche `proto/personnage-assis`, sans le mannequin : sa page de planche et le script qui la
remplit, qui posent côte à côte les images d'un demi-coup à pas fixe. À y joindre : un script qui ouvre un
Chromium déjà installé et enregistre la planche, ou la page entière aux deux formats, et un skill du projet qui dit
quand et comment s'en servir. T-0021 apporte `playwright-core` et le choix du navigateur : s'en servir. La
planche ne se publie pas avec la page. À faire avant T-0023, la première tâche qui en a besoin.

## Fait quand

- [x] une commande enregistre la planche d'un demi-coup choisi, et une autre la page entière, en Pixel 7 et en 1280 × 720 ; l'agent a regardé les images
- [x] la page construite ne contient rien de l'outil
- [x] un skill du projet dit comment s'en servir, sans rien recopier de la mémoire
