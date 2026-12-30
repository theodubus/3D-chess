<!-- socle: couche=backlog zone=publique -->
# B-0025 — L'ancien choix d'une prise ne sert plus qu'à ses tests

> statut : ouvert · origine : J-2026-12-30-Q · lu : backlog@bd40856e · réserve : le retirer supprime des tests : attend l'accord de Théo, demandé avec le lien du niveau 2 · trié : L-0015

Depuis ADR-0024, `seekGrasp`, `chooseGrasp` et `pickGrasp`, dans `src/scene/grasp.ts`, ne servent plus à la page : seuls leurs onze tests, dans
`src/scene/grasp.test.ts`, les appellent. Les retirer supprime ces tests, ce que la politique réserve à Théo (point 2).

## Satisfait quand

- [ ] Théo a dit oui ou non, et le code et ses tests sont retirés s'il a dit oui
