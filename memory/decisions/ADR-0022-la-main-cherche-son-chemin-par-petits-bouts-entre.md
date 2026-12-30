<!-- socle: couche=decisions zone=publique -->
# ADR-0022 — La main cherche son chemin par petits bouts, entre deux images, et d'avance pendant que l'autre rentre

> statut : acceptée · date : 2026-12-30 · lu : decisions@f33c8d06

## Contexte

Avant de partir, une main essaie des centaines de postures avec tout le corps (ADR-0020@b61b1092) : de 50 à 300 millièmes de seconde par
coup. Tout se faisait d'un bloc. Dans la page construite, processeur ralenti quatre fois, l'image s'arrêtait deux fois par coup, un quart de
seconde le plus souvent, sept dixièmes au pire. T-0030@a67c477b demande une page fluide sur un téléphone.

## Décision

- **La recherche rend la main après chaque essai** (`src/scene/search.ts`) : la page lui donne huit millièmes de seconde par image, ou la moitié
  de l'image si dessiner est plus long. Menée d'une traite ou par bouts, elle trouve la même chose, et un test le vérifie.
- **La page fait passer un pas du jeu à la fois**, à toutes les vitesses, et ne passe au suivant que si aucune main ne cherche.
- **Tant qu'une main cherche, le jeu attend et les joueurs respirent.** L'image ne s'arrête plus ; la partie, si, un instant.
- **Le coup suivant se cherche d'avance.** La lecture l'annonce à la scène dès que le précédent est posé (`expect`). La scène prévoit où sera chaque
  main au moment de partir, et cherche sur cette copie pendant le repos, avec le temps que le reste laisse. Au départ, elle prend ce
  qu'elle a trouvé. Si une main est partie entre-temps, ou si le coup commence à un autre moment, elle cherche à nouveau.
- **Un trajet se regarde de loin en loin d'abord**, puis entre deux : il se refuse plus tôt, et le trajet gardé est le même.

Écartés : chercher dans un fil à part, qui demanderait d'y charger le modèle et d'y tenir une seconde copie de la scène ; laisser les autres
mains avancer pendant une recherche, qui les croirait là où elles ne sont plus.

## Conséquences

En direct, rien ne s'annonce : le moteur répond quand il veut. La main cherche alors au moment de partir, ce qui se voit peu, les autres étant
déjà rentrées. La main qui vient de poser une pièce y reste le temps de trouver par où rentrer : environ un tiers de seconde par coup sur
un processeur quatre fois plus lent que celui de ces essais. Pour revenir en arrière : `unhurried` à faux dans `src/ui/page.ts`, et tout se cherche
d'une traite.
