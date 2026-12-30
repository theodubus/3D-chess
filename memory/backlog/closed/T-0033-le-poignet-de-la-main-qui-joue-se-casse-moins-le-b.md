<!-- socle: couche=backlog zone=publique -->
# T-0033 — Le poignet de la main qui joue se casse moins : le bras passe plus bas

> statut : fait · origine : J-2026-12-30-M · besoin : B-0004 · lu : backlog@73991074 · ref : J-2026-12-30-P

Théo : « parfois il casse beaucoup le poignet en jouant […] on peut aussi imaginer des deplacements ou le bras et plus bas et le poignet moins cassé ? » Ses exemples, dans la
partie des coups spéciaux, la cinquième des exemples : 7. Be2 et 8. O-O, vus de côté. L'avant-bras y est presque à plat, loin au-dessus de l'échiquier, et la main
tombe à la verticale.

Où regarder, rien n'est encore mesuré : les prises et leur ordre, `GRASPS` et `EASY` dans `src/scene/grasp.ts`, qui plongent la main vers la pièce ; le coude,
dans `src/scene/arm.ts`. Rien ne compte aujourd'hui l'angle du poignet : une prise très cassée vaut autant qu'une autre. Entre d'autres pièces, plonger évite aussi
de les toucher : l'angle peut coûter sans être interdit.

## Fait quand

- [x] l'angle du poignet est mesuré sur les cinq parties en exemple, avant et après, et le relevé est au journal
- [x] un test tient une limite écrite et justifiée, et 7. Be2 et 8. O-O de la partie des coups spéciaux passent nettement dessous
- [x] les parties entières passent toujours : rien ne se traverse, aucun coude ne saute
- [x] ces deux coups sont regardés en planches, de côté, avant et après
