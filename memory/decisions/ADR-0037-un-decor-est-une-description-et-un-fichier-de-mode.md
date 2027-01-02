<!-- socle: couche=decisions zone=publique -->
# ADR-0037 — Un décor est une description et un fichier de modèles ; presque toute sa lumière est cuite

> statut : acceptée · date : 2027-01-02 · lu : decisions@913014a1

## Contexte

B-0035@e3fab382 demande que le décor devienne une description que la scène lit. Théo a validé le salon (J-2027-01-02-E@d7c23641) : 120 000 points, une vingtaine d'images, des ombres douces et quatre rebonds de lumière, qu'un téléphone ne calcule pas en direct.

## Décision

**Un décor, c'est deux fichiers** : une description (`src/scene/decor/salon.json`, au format de `src/scene/decor/plan.ts`) et un fichier de modèles (`src/scene/assets/salon.bin`), un `.glb` compressé où chaque objet dit sa sorte et son côté de la pièce (`src/scene/decor/kinds.ts`). `Decor` les monte sans connaître le salon ; un autre lieu s'ajoute par ses deux fichiers.

**Sa lumière est cuite, point par point**, celle du feu à part, que la page fait vaciller. Seule la lampe de la table éclaire en direct : elle porte l'ombre des mains et des pièces.

**La scène d'avant reste** : `createScene` n'a pas changé, et sert tant que le salon n'est pas là, ou s'il manque.

**Le siège dit comment on s'y tient** (`Comfort`, `src/scene/body.ts`) : adossé, le dos part en arrière et revient sans hâte ; au bord d'une chaise, rien ne change. Une main qui porte une pièce est suivie sans retard : elle a choisi sa prise pour ce dos-là. Avec le retard, un poignet montait à 52 degrés et un doigt entrait de 4,5 mm dans une pièce ; sans lui, 48,6 degrés et 2,7 mm.

Écarté : un format à nous, comme dans l'aperçu ; three.js lit déjà le `.glb`, et le fichier s'ouvre dans n'importe quel outil. Écarté : des images de lumière plutôt que des points ; elles demandent un dépliage sans couture de toute la pièce, pour un poids voisin.

## Conséquences

Déplacer un meuble ou une lampe demande de recuire, trois minutes, puis de ranger le fichier : l'historique de git grossit alors de 3 Mo. La pendule de la table n'est pas cuite : en changer ne demande rien.

La page perd un quart de ses points quand ses images sont lentes, jusqu'à un point par pixel (`Sharpness`, `src/scene/view.ts`) : aucun téléphone n'a été mesuré.
