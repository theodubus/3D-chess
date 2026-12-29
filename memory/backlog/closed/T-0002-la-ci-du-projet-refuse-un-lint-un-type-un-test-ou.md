<!-- socle: couche=backlog zone=publique -->
# T-0002 — La CI du projet refuse un lint, un type, un test ou une construction en échec

> statut : fait · origine : J-2026-12-29-F · besoin : B-0001 · lu : backlog@21b30624 · après : T-0001 · ref : J-2026-12-29-L

Un workflow du projet, à côté de celui du socle, qui ne lance ni lint, ni vérification
des types, ni construction : le mettre dans l'adaptateur demanderait l'accord de Théo.

## Modèle de menace

Ce que le workflow arrête : un changement de bonne foi qui casse une règle de lint, un type,
un test ou la construction ; la pull request a alors une CI rouge.

Ce qu'il laisse passer : une page qui se construit mais s'affiche mal ou pas du tout, que
seule une capture regardée montre ; un changement qui assouplit les réglages de lint, des
types ou le workflow lui-même, que voit la revue ; la fusion malgré un rouge, `main`
n'exigeant que la CI du socle.

## Fait quand

- [x] le workflow est vert sur la pull request du squelette
- [x] chacune des quatre étapes, lancée en local sur une erreur introduite exprès, échoue ; le journal le relève
