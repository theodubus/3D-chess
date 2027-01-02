<!-- socle: couche=backlog zone=publique -->
# B-0035 — Le salon, un premier lieu avec sa lumière

> statut : ouvert · origine : J-2026-12-31-S · lu : backlog@0eee8cb0 · priorité : haute

Étape 1. Un petit salon calme, le soir : une lampe au-dessus de la table, une bibliothèque, un tapis. L'aperçu du 31 décembre (J-2026-12-31-U) en montre un premier état, que Théo n'a pas encore jugé ; son code est `memory/passation/apercu-scene.patch`. Connu : le tapis est très présent, et les noirs sont sombres vus de dos.

C'est ici que le décor devient une description que la scène lit (lieu, lumière, puis pièces et pendule) : `createScene`, dans `src/scene/scene.ts`, n'en connaît qu'un, écrit en dur.

## Satisfait quand

- [ ] Théo l'a validé sur un aperçu, après ses retours
- [x] il est en ligne, et la page reste fluide sur le téléphone de Théo (J-2027-01-02-M)
- [ ] un autre décor s'ajouterait en écrivant sa description, sans toucher à la scène
