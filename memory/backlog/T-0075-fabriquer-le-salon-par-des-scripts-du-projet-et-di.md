<!-- socle: couche=backlog zone=publique -->
# T-0075 — Fabriquer le salon par des scripts du projet, et dire d'où vient chaque chose

> statut : ouvert · origine : J-2027-01-02-E · besoin : B-0035 · lu : backlog@f15d815c

Ce que fait aujourd'hui `memory/passation/apercu-salon.patch`, rangé dans un dossier salon de `scripts/`, et réduit à ce que Théo a gardé : les modèles venus de Poly Haven, de Quaternius et d'opengameart.org, le chat, le coussin, la pièce, la cuisson de la lumière. Le correctif quitte alors `memory/passation/`.

D'où partir : ce correctif, réduit aux choix de Théo, se pose sur commit:24e77f5 avec les deux retouches de `src/scene/body.ts` et de `src/scene/seat.ts` qu'il attend (commit:d067bf8 les porte dans l'ancien correctif) ; tout.sh, dedans, a refait le salon du 2 janvier en six minutes (J-2027-01-02-F). Le rangement, `scripts/salon/pack.ts`, est déjà au propre, et `src/scene/decor/salon-games.test.ts` vérifie ce que mesuraient envelope.ts et la moitié de props.py. Le vrai corps s'adosse maintenant seul (`Comfort`) : bodies.ts et light.ts n'ont plus à le régler.

## Fait quand

- [ ] une commande du projet refait le fichier du salon depuis ses sources, nommées et vérifiées par leur empreinte
- [ ] `ASSETS.md` dit de chaque chose d'où elle vient, sa licence lue à la source, et ce qui en est gardé
- [ ] la page publie ces mentions avec les autres
