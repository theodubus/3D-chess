<!-- socle: couche=decisions zone=publique -->
# ADR-0017 — Un joueur assis est une posture : son squelette s'en déduit en entier, et la page marche sans lui

> statut : acceptée · date : 2026-12-29 · lu : decisions@0af68f37

## Contexte

Deux joueurs s'assoient dans la page, avec le corps de Quaternius que Théo a gardé (D-0013@18ce951e). L'essai
de la branche `proto/personnage-assis` menait un seul corps, embarqué dans le code, et posait son avant-bras où est
maintenant la pendule (ADR-0014@a52da4ed). La page ne dessinait que ce qui change (ADR-0016@b4324114).

## Décision

- **Une posture dit tout** : où pince chaque main et comment elle est tournée, de combien le dos se penche, ce que
  regarde la tête, l'air dans la poitrine. Le squelette s'en déduit à chaque image, par calcul direct, sans rien garder de
  l'image d'avant : la même posture donne la même image, et un test la mesure sans navigateur.
- **Le corps suit les mains.** Le dos se penche juste assez pour que le bras arrive, et au-delà d'une vingtaine de degrés le
  joueur se soulève de sa chaise : couché sur l'échiquier, il cachait tout.
- **Aucun os du bras ne se tord à l'épaule.** Le squelette n'a pas d'os pour répartir une torsion : c'est elle qui donnait au
  bras la forme bizarre que Théo a vue (J-2026-12-29-BE@5299a4ef). Le coude, une boule, plie en tout sens.
- **Les avant-bras attendent au bord de la table**, devant l'échiquier, les coudes devant le dos : la pendule et les pièces
  prises gardent leurs places. Le modèle est réduit de 8 % : ses mains cachaient trop l'échiquier.
- **Le modèle se charge à part.** Tant qu'il n'est pas là, ou s'il manque, les pièces se déplacent seules, comme avant :
  la page s'ouvre aussi vite, et ce que le niveau 1 savait faire sert encore.
- **Une fois assis, ils respirent, et la page dessine sans cesse**, partie arrêtée comprise. La pause n'arrête que le geste.
- Les vues « Près » et « Loin » passent du dos des blancs au côté : elles les auraient eus devant elles. La
  lumière aussi, pour que leur ombre tombe hors de l'échiquier.

## Conséquences

Une page ouverte use maintenant la batterie même si l'on ne fait rien ; cachée, elle s'arrête. Le coût se mesure
avant que Théo valide la page. Le modèle, ses mesures et ce qu'on en garde sont dans `ASSETS.md`, le squelette dans
`src/scene/skeleton.ts`, `src/scene/arm.ts` et `src/scene/body.ts`. Pour revenir en arrière, il suffit que `src/main.ts` ne
donne plus de modèle à la page.
