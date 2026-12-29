<!-- socle: couche=backlog zone=publique -->
# B-0001 — La page se construit, se teste et se publie

> statut : ouvert · origine : J-2026-12-29-B · lu : backlog@e3b0c442 · après : D-0001

Le squelette du projet, première étape du cadrage : Vite, TypeScript, three.js, une page
qui affiche une scène, et un lien que Théo ouvre. Le lieu de publication attend sa
réponse aux questions de départ (D-0001).

L'adaptateur du socle ne lance que les tests (vitest) et la mutation (Stryker). Le lint
et la vérification des types, que le cadrage veut en CI, y sont déclarés absents :
ils vont dans un workflow du projet, ou dans l'adaptateur avec l'accord de Théo.

## Satisfait quand

- [ ] un lien ouvre la page, sur téléphone comme sur ordinateur, et une scène 3D s'y affiche
- [ ] une pull request qui casse le lint, les types ou un test a une CI rouge
- [ ] le dépôt porte le texte de sa licence, AGPL-3.0-or-later
