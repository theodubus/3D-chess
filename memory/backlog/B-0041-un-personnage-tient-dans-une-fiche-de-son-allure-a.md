<!-- socle: couche=backlog zone=publique -->
# B-0041 — Un personnage tient dans une fiche, de son allure à son caractère

> statut : ouvert · origine : J-2026-12-31-X · lu : backlog@77c35cce · après : B-0033

Étape 10. Théo préfère la fiche à une simple liste, si elle reste simple : le jeu propose quelques personnages, et quelqu'un peut ouvrir la sienne. Si elle se révèle trop lourde, la liste seule suffit.

La fiche ne contient que des choix et des nombres, parmi les corps, tenues, couleurs, gestes et caractères du jeu : ni modèle 3D ni geste inédit, « ça me va très bien » (D-0029), et jamais de code. Les personnages du jeu sont écrits de la même façon. Aujourd'hui, les couleurs sont dans `src/scene/players.ts` et les habitudes dans `src/scene/habits.ts`, en constantes.

## Satisfait quand

- [ ] Théo l'a validé sur un aperçu, après ses retours
- [ ] en ligne, chaque joueur se choisit dans une liste, et chacun y est une fiche
- [ ] une fiche ouverte depuis un fichier donne son personnage, et une fiche fautive dit ce qui ne va pas
