<!-- socle: couche=backlog zone=publique -->
# L-0024 — Lot du salon dans la page

> statut : en cours · origine : J-2027-01-02-E · après : T-0074, T-0075 · lu : backlog@f15d815c · utilisation-début : 7 % @ 2027-01-02T12:10:00Z, 91 % @ 2027-01-04T02:00:00Z

Le salon que Théo a validé passe de l'aperçu à la page : T-0074 le monte et l'anime, T-0075 range ce qui le fabrique. Les deux partagent le fichier du salon et la table de ses matières. Nouveau : un dossier decor dans `src/scene/`, un dossier salon dans `scripts/`. Touchés : `src/scene/body.ts`, `src/scene/seat.ts`, `src/scene/seated-play.ts`, `src/scene/players.ts`, `src/ui/page.ts`, `ASSETS.md`.

## Revues

### Passe 1 — 2027-01-02

Commits : 24e77f5..c1a208a
- Bloquant : chaque coup prévu refabriquait les places des mains de qui s'adosse, et la main gauche sursautait
- Bloquant : le fond d'attente couvrait sans limite une partie déjà lancée, contre ADR-0037
- Bloquant : les essais du navigateur lisaient la scène du reflet, ou dessinaient le salon sans carte graphique
- Ouvre : rien
