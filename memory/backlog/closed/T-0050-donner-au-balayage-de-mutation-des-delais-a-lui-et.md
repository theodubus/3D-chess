<!-- socle: couche=backlog zone=publique -->
# T-0050 — Donner au balayage de mutation des délais à lui, et le lancer une fois

> statut : fait · origine : J-2026-12-31-S · besoin : B-0030 · lu : backlog@0eee8cb0 · ref : ce commit

Des délais propres au balayage, par `stryker.config.json` ; ni un test ni une valeur attendue ne change. Le lancer une fois à la main avant mardi.

## Fait quand

- [x] `npx stryker run --dryRunOnly` passe
- [x] un balayage lancé à la main est allé au bout, ou dit ce qui l'arrête
