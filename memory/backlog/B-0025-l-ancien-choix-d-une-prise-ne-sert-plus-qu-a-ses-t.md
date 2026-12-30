<!-- socle: couche=backlog zone=publique -->
# B-0025 — L'ancien choix d'une prise ne sert plus qu'à ses tests

> statut : ouvert · origine : J-2026-12-30-Q · lu : backlog@bd40856e

Depuis ADR-0024, `seekGrasp`, `chooseGrasp` et `pickGrasp`, dans `src/scene/grasp.ts`, ne servent plus à la page : seuls leurs dix tests, dans
`src/scene/grasp.test.ts`, les appellent. Les retirer supprime ces tests, ce que la politique réserve à Théo (point 2). Il a dit oui (D-0020).

## Satisfait quand

- [ ] Théo a dit oui ou non, et le code et ses tests sont retirés s'il a dit oui
