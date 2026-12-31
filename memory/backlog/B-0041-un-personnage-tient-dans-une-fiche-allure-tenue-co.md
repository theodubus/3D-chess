<!-- socle: couche=backlog zone=publique -->
# B-0041 — Un personnage tient dans une fiche : allure, tenue, couleurs, gestes et caractère

> statut : ouvert · origine : J-2026-12-31-X · lu : backlog@77c35cce · réserve : après les étapes du niveau 3 qu'elle prolonge ; à placer quand Théo aura confirmé le découpage · trié : L-0022

Idée de Théo, sa préférence, « si customiser un personnage est simple » : le jeu propose quelques personnages, et quelqu'un peut arriver avec sa propre fiche. Sinon, une liste par défaut suffit.

La fiche ne contient que des choix et des nombres, parmi ce que le jeu sait faire, jamais du code : elle se lit donc sans risque. Les personnages par défaut sont écrits de la même façon, et la liste seule ne coûte rien de plus. Aujourd'hui, les couleurs sont dans `src/scene/players.ts` et les habitudes dans `src/scene/habits.ts`, en constantes.

## Satisfait quand

- [ ] les personnages proposés par le jeu sont chacun une fiche
- [ ] une fiche ouverte depuis un fichier donne son personnage, et une fiche fautive dit ce qui ne va pas
