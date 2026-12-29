<!-- socle: couche=backlog zone=publique -->
# T-0010 — Une pièce avance au ras de l'échiquier, et n'en survole une autre que si elle ne peut pas l'éviter

> statut : fait · origine : J-2026-12-29-AD · besoin : B-0002 · lu : backlog@d33864f5 · ref : ce commit

Théo trouve les mouvements peu naturels : « chaque pièce est levée bien haut ». Deux causes, dans
`src/scene/pieces.ts` et `src/scene/carry.ts` : une pièce survole toute voisine à moins d'une case
de son trajet, même quand elle passerait entre elles, et le trajet monte d'abord, avance ensuite.
Mesurer plutôt la place réelle, par les rayons des pièces, et fondre la montée dans l'avance. Le
cavalier et la tour du roque passent toujours par-dessus. Les tests qui affirment le geste
d'aujourd'hui ne changent qu'une fois D-0009 validée.

## Fait quand

- [x] un test montre qu'une pièce dont le chemin est libre, un fou entre deux pions compris, reste au ras de l'échiquier
- [x] un test montre qu'aucune pièce n'en traverse une autre, de toute la partie de test et des parties en exemple
- [x] l'agent a regardé une planche de captures à pas fixe, avant et après
