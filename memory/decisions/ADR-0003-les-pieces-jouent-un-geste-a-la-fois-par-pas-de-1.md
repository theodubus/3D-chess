<!-- socle: couche=decisions zone=publique -->
# ADR-0003 — Les pièces jouent un geste à la fois, par pas de 1/240 de seconde, sans savoir qui mène la partie

> statut : acceptée · date : 2026-12-29 · lu : decisions@13f5e3ae

## Contexte

L'animation (T-0006@d3110e2a) doit rendre la même image au même instant, et dire quand un
geste finit (F-0007@e4c47706). Le lecteur de PGN puis le moteur en direct la commandent.

## Décision

- Le temps se compte en pas de 1/240 de seconde. L'horloge de la page en fait des pas entiers et
  garde le reste ; la vitesse de lecture change le nombre de pas, jamais leur taille. À 1/60, une
  image recevrait tantôt zéro pas, tantôt deux, et le mouvement saccaderait.
- La scène joue un geste d'ADR-0001@de2c197e à la fois : `begin` le commence, `step` l'avance d'un
  pas et rend vrai au pas qui le finit. Elle ne connaît ni l'heure, ni la partie, ni la suite.
- Une pièce se soulève juste assez pour passer par-dessus celles de son chemin, sans en
  traverser aucune.
- Une pièce prise sort par le côté le plus proche et disparaît en touchant la table ; une pièce
  neuve entre par le même chemin.

## Conséquences

La pendule du mode en direct se branchera sur ce que rend `step`. Au niveau 2, la main suit la
même trajectoire, et la pièce prise peut disparaître comme le veut F-0005@8bf6c3d2 ; au niveau 3,
elle resterait sur la table, là où elle disparaît aujourd'hui. Hauteurs et durées sont des
constantes de `src/scene/carry.ts` et `src/scene/pieces.ts`, à régler sur l'avis de Théo.
