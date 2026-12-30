<!-- socle: couche=backlog zone=publique -->
# T-0037 — Retirer l'ancien choix d'une prise et ses dix tests

> statut : fait · origine : J-2026-12-30-S · besoin : B-0025 · lu : backlog@3796c6fe · ref : J-2026-12-30-U

Théo a dit oui (D-0020) : `seekGrasp`, `chooseGrasp` et `pickGrasp`, dans `src/scene/grasp.ts`, ce qui ne sert qu'à elles, et leurs dix tests, que la décision nomme.

## Fait quand

- [x] ces fonctions et leurs dix tests ont disparu, et aucun autre test ne change
- [x] la suite passe
