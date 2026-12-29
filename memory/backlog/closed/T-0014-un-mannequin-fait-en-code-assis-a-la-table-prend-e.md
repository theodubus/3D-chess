<!-- socle: couche=backlog zone=publique -->
# T-0014 — Un mannequin fait en code, assis à la table, prend et pose les pièces d'une partie, sur une branche jetable

> statut : fait · origine : J-2026-12-29-AJ · besoin : B-0015 · lu : backlog@d0203bec · ref : J-2026-12-29-AX

Le plus gros risque est le bras : il se juge sans attendre un vrai personnage. Sur une branche
`proto/…` qui part de la branche par défaut, un mannequin fait de formes simples, assis du côté des
blancs : un torse qui se penche, une tête qui suit la main, un bras de deux os. La main suit le trajet
que la pièce fait déjà (ADR-0006@cfb4d352, ADR-0008@eefb40cc), l'attrape avant et la relâche après ; à
une prise, elle mène celle qui prend, puis l'autre, ou l'inverse : l'essai le dira.

La pose du bras se calcule directement, deux os et un coude, sans le solveur de three.js, dont le
cadrage dit les tremblements. L'échiquier fait près d'un demi-mètre : les dernières rangées demandent
de se pencher, ou un bras trop long.

## Fait quand

- [x] un test de cette branche montre qu'aucun os ne s'étire et que la main est sur la pièce à chaque pas, sur les coups blancs de la partie de l'Opéra, ou nomme les cases hors d'atteinte
- [x] l'agent a regardé des planches à pas fixe d'un coup simple, d'une prise et d'un roque, et le journal dit ce qu'il y a vu
