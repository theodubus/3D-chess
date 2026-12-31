<!-- socle: couche=decisions zone=publique -->
# ADR-0033 — La main du mannequin prend les proportions et la paume d'une vraie, par le script du modèle, et pince là où son pouce arrive

> statut : acceptée · date : 2026-12-31 · lu : decisions@c2af9472

## Contexte

T-0047@6938aa0e : Théo trouvait la main peu naturelle, les doigts presque égaux et le pouce trop long. Il a choisi sur aperçu la main du mannequin corrigée, son coussinet, sa paume marquée, et accepté la licence MIT de la main de WebXR (D-0023@86d4c65e). L'aperçu était fait par deux scripts jetables, sans test ni geste remesuré.

## Décision

- **Tout se fait dans le script du modèle**, en modules testés : `scripts/models/hand.ts` élargit le pouce (ADR-0031@fc5b85c7, ADR-0032@61051c97), puis donne à chaque doigt sa longueur et sa base ; `scripts/models/palm.ts` coupe la paume en seize fois plus de triangles et lui donne le volume de la main de WebXR. `ASSETS.md` dit comment le relancer.
- **La forme est celle de l'aperçu**, à moins d'un dixième de millimètre près. Une seule différence, voulue : le bord de la paume reste sur l'anneau du poignet, qui perçait la peau dans l'aperçu.
- **Le point pincé se rapproche du pouce de ce qui lui manque** (`pinchOf`, dans `src/scene/arm.ts`). Le pouce, plus court de près de deux centimètres, n'arrivait plus à la pièce ; un point fixe assez près pour lui pliait l'index à plus de cent degrés. L'ancienne main ratait déjà de près de cinq millimètres quand elle plongeait raide ; la neuve, de deux au plus, voulus.
- **C'est le coussinet qui porte la main posée**, comme sur une vraie : elle monte de deux millimètres et demi, et les doigts descendent d'autant. Une main qui se retire recule d'un centimètre et demi de moins : plus loin, plus rien ne la portait.
- **Le texte de la licence est dans le modèle lui-même**, que la page télécharge, et dans le dépôt.

Écarté : la main de WebXR entière, que Théo a trouvée moins naturelle. Écarté aussi : cambrer davantage le pouce vers le dehors ; il s'écarte des pièces, mais la main au menton entre dans la poitrine.

## Conséquences

Les cinq parties passent, et la mesure des mouvements ne nomme toujours que 4… Be6, dont le détour passe de 27 à 30 centimètres. Un tiers des demi-coups prennent ou posent la pièce autrement, et le poignet de 9… fxe6 passe de 34 à 59 degrés : le journal en donne la liste. **Ces gestes tiennent à peu** : déplacer le point pincé d'un millimètre faisait faire à 9… fxe6 un détour de cinq centimètres, ou entrer le pouce dans un pion à 15. Bxf4 de l'Immortelle. Toute retouche de la main se remesure donc sur les parties entières, comme le disait déjà ADR-0032@61051c97.

Le modèle pèse 388 Ko au lieu de 278. Les nombres `root` et `reach` de `THUMB`, dans `src/scene/arm.ts`, sont lus sur lui : un test échoue s'ils ne lui vont plus. Pour revenir en arrière : `git revert` du commit, qui rend le modèle et les gestes d'avant.
