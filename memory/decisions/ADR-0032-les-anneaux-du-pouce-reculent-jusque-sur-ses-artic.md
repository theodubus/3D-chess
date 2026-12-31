<!-- socle: couche=decisions zone=publique -->
# ADR-0032 — Les anneaux du pouce reculent jusque sur ses articulations, et ses os ne bougent pas

> statut : acceptée · date : 2026-12-30 · lu : decisions@93fa9038

## Contexte

T-0046@fc228d33 : Théo voit le premier anneau brun du pouce « au debut de la premiere phalange », et le pouce se plier au bon endroit. Le modèle d'origine met ses deux anneaux à 12,3 et 7,9 millimètres au-delà de leurs articulations, quand ceux des autres doigts en sont tous à moins de quatre. L'anneau est ce que deux coques claires laissent voir d'une boule brune.

## Décision

- **Les anneaux reculent, les os non** : déplacer une articulation changerait toutes les prises, et Théo la trouve bien placée.
- **Chaque boule recule d'un bloc, avec le bord des deux coques qui l'entourent** : 12,3 millimètres au premier pli, 8 au second. La paume se raccourcit, chaque phalange s'étire entre ses deux bouts. Le bout du pouce, qui pince et qui se pose, ne bouge pas.
- **La largeur d'ADR-0031@fc5b85c7 ne change pas** : elle se calcule avant que la forme glisse.

## Ce que les gestes en font

La main choisit entre des prises très proches, et sent les pièces par un point de sa peau tous les douze millimètres : la moindre forme neuve en change quelques-unes. Près de cinquante formes ont été essayées contre les cinq parties, chemin par chemin ; aucune ne laisse tous les gestes tels quels.

- **Avec celle-ci**, une douzaine de demi-coups sur 182 prennent ou posent la pièce autrement, d'autres vont un peu plus vite ou moins vite. Cinq poignets se plient moins, comme à 21. Nxg7+ de l'Immortelle, de 47,6 à 37,2 degrés, et quatre plus, au pire de 38,5 à 45,5 à 3… Bc5 de la Toujours verte ; le pire de tous ne change pas, 58. 20… Nxe7 garde sa prise, à 40,91 degrés au lieu de 40,93.
- **N'étirer que le bord de la dernière coque** changeait moins de chemins, huit de plus d'un centimètre au lieu de trente et un, mais cassait le poignet à 60,6 degrés à 20… Nxe7, que Théo a approuvé.
- **Reculer le second anneau de 7,5 ou 7,75 millimètres** faisait entrer le pouce de 3,2 millimètres dans une pièce, au mat des Coups spéciaux ; le test en tolère trois.

## Conséquences

Un test de `src/scene/body.test.ts` tient les vingt-huit anneaux des deux mains à moins de quatre millimètres de leur articulation, et la coque qui suit à moins de sept. Toute retouche de la main se remesure sur les cinq parties entières. L'empreinte neuve du modèle est dans `ASSETS.md`. Pour revenir en arrière : les profils `slide` de `THUMB`, dans `scripts/models/player.ts`.
