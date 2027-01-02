<!-- socle: couche=backlog zone=publique -->
# T-0078 — Plafonner en CI le poids de la page et ce qu'elle dessine

> statut : ouvert · origine : J-2027-01-02-L · besoin : B-0053 · après : T-0076, T-0077 · lu : backlog@91526fe2

Un plafond sur ce que la page télécharge, sur les objets dessinés par image et sur les triangles, posé un peu au-dessus de ce que laissent T-0076 et T-0077. `memory/passation/mesurer-le-poids.cjs.txt` compte déjà tout cela dans la page construite, en rendu logiciel ; ces comptes ne dépendent pas de la machine, à la différence des durées, que rien ne plafonne.

La CI du projet est `.github/workflows/project.yml`. Relever un plafond se dit au journal, avec sa raison.

## Fait quand

- [ ] la CI échoue sur une page trop lourde, et dit quoi et de combien
- [ ] un essai le prouve sur une page alourdie exprès
- [ ] `memory/passation/` ne garde plus le script
