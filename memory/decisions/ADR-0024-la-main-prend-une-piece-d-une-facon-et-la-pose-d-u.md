<!-- socle: couche=decisions zone=publique -->
# ADR-0024 — La main prend une pièce d'une façon et la pose d'une autre, choisies par l'angle réel du poignet

> statut : acceptée · date : 2026-12-30 · lu : decisions@49856306

## Contexte

T-0033@ee87431b : Théo voit le poignet se casser en jouant, l'avant-bras à plat loin au-dessus de l'échiquier. Les prises s'essayaient dans un ordre fixe,
de la plus naturelle à la plus acrobatique (ADR-0018@24a96c0e), et rien n'y comptait l'angle du poignet : 67 degrés en médiane, 120 au pire.

## Décision

- **Le coût d'une prise compte l'angle réel du poignet**, celui de la main avec l'avant-bras une fois le bras plié. Jusqu'à vingt-cinq degrés, le coude le
  plus bas l'emporte ; au-delà, l'angle coûte de plus en plus. Il n'interdit rien : entre d'autres pièces, plonger évite de les toucher.
- **La main prend d'une façon et pose d'une autre.** Une prise se cherche à chaque bout du trajet, et la main passe de l'une à l'autre pendant que la pièce
  est en l'air ; sinon dès qu'elle la soulève, ou jusqu'à la poser. Un seul bout la contraint d'ordinaire : une pièce prise se reprend tout contre
  celle qu'on vient de poser, puis plus rien ne gêne.
- **Ce qu'on touche et l'angle se pèsent dans une même note.** Les trois meilleures prises de chaque bout s'essaient ensemble ; si toutes butent en chemin, on
  en cherche qui passent là où elles ont buté. Après huit cents essais, la moins mauvaise est gardée.
- **Le trajet choisi se regarde tous les douze millimètres.** Treize endroits, quelle que soit sa longueur, laissaient la main passer de neuf millimètres dans
  un roi au milieu d'une longue prise.
- **Un test tient soixante degrés**, sur les cinq parties entières : ce que demandent au plus les gestes de tous les jours, cinquante-quatre degrés en
  flexion et soixante en extension selon [Ryu et ses collègues, 1991](https://mayoclinic.elsevierpure.com/en/publications/functional-ranges-of-motion-of-the-wrist-joint/).

Écarté : une seule prise de bout en bout, triée par l'angle. Elle suffisait presque partout, mais laissait à cent degrés les pièces qu'on emporte.

## Conséquences

Trouver une prise demande deux fois plus de calcul en tout, par petits bouts comme avant (ADR-0022@6378f0f8) : la page reste aussi fluide. La recherche est dans
`src/scene/hold.ts`. Les anciennes fonctions de `src/scene/grasp.ts`, `seekGrasp` et ses deux voisines, ne servent plus qu'à leurs tests ; les retirer revient à
Théo, puisqu'elles emportent des tests. Pour rendre la main plus ou moins souple : `COST` et `EASE`, dans `src/scene/hold.ts`.
