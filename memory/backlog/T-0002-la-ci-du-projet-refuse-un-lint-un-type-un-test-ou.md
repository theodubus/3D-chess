<!-- socle: couche=backlog zone=publique -->
# T-0002 — La CI du projet refuse un lint, un type, un test ou une construction en échec

> statut : ouvert · origine : J-2026-12-29-F · besoin : B-0001 · lu : backlog@21b30624 · après : T-0001

Un workflow du projet, à côté de celui du socle, qui ne lance ni lint, ni vérification
des types, ni construction : le mettre dans l'adaptateur demanderait l'accord de Théo.

## Fait quand

- [ ] le workflow est vert sur la pull request du squelette
- [ ] chacune des quatre étapes, lancée en local sur une erreur introduite exprès, échoue ; le journal le relève
