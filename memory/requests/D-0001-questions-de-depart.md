<!-- socle: couche=demandes zone=publique -->
# D-0001 — Les questions de départ du projet

> date : 2026-12-29 · origine : `socle init`

## Décision demandée

Répondre aux 7 questions de départ ci-dessous, ou accepter tous leurs
défauts d'un mot.

## Contexte

**Le projet.** Ce dépôt, 3D-chess, accueillera une page web en 3D où deux
personnages stylisés, assis à une table, jouent une partie d'échecs en déplaçant
les pièces à la main. La partie est rejouée depuis un fichier PGN (la notation
usuelle d'une partie), ou jouée en direct par ton moteur d'échecs, ShallowRed.

**Le chantier.** L'installation du socle, un outil qui garde la mémoire du
projet dans le dépôt, vérifie ce que l'agent y produit, et te pose en demandes
comme celle-ci les décisions qui te reviennent. Ton document de cadrage du
29 octobre 2026 est archivé, et l'agent en a tiré dix faits « supposés », deux
étapes et leurs besoins. Aucun code n'est écrit.

**La question.** Avant d'écrire le code, l'agent te demande ce qu'il ne peut pas
déduire du document. Le socle pose les cinq premières questions à tout
projet ; leurs défauts viennent de ton document. Les deux dernières viennent
de passages qui s'y contredisent.

## Questions

1. **Quel est le but du projet, en une phrase ?** Défaut : une page web où deux personnages stylisés jouent physiquement une partie d'échecs, un spectacle et pas un outil de jeu. Ce que ça change : le but ordonne le travail à faire.
2. **Dans quel langage, avec quels outils de test ?** Défaut : TypeScript, construit par Vite, comme le dit ton document ; tests par vitest, et mutation par Stryker (elle abîme le code exprès pour voir si les tests le remarquent). Ce que ça change : c'est ainsi que le socle lance les tests ; en changer ensuite demande ton accord.
3. **La politique d'autonomie par défaut te convient-elle ?** L'agent décide seul de ce qui se défait sans peine ; il te demande avant de supprimer un test, de relâcher un seuil ou de faire un choix coûteux à défaire ; publier, pousser sur la branche par défaut et fusionner te reviennent. Défaut : oui, telle quelle. Ce que ça change : toi seul la modifies, dans `.socle/policy.toml`.
4. **Une seule pull request ouverte à la fois, ou une par tâche ?** Défaut : une seule, à laquelle chaque lot fini s'ajoute, et que tu fusionnes quand tu veux. Ce que ça change : une par tâche se relit tâche par tâche, mais t'en donne plus à fusionner.
5. **Quelles contraintes et quelles règles de travail ?** Défaut : celles de ton document. Licence AGPL-3.0-or-later, dépendances compatibles, modèles en CC0, moteur jamais modifié, tests écrits avec le code, commentaires en français et code en anglais, fusion en `merge`. Le `CLAUDE.md` que tu avais préparé n'est pas copié à la racine : il se dit seul à faire autorité, un rôle que tiennent ici `AGENTS.md` et la mémoire. Son texte reste entier dans le document archivé. Ce que ça change : ces règles restent « supposées » jusqu'à ta réponse, et l'agent les suit déjà.
6. **La page se publie-t-elle sur GitHub Pages ?** La section « Le besoin » de ton document range « tourner sur GitHub Pages » parmi ce que le projet ne fait pas ; le `CLAUDE.md` préparé demande au contraire une publication sur GitHub Pages à chaque étape. Défaut : oui, sur GitHub Pages, la seule voie que le document décrit pour te donner un lien. Ce que ça change : sinon, il faut choisir un autre hébergeur avant la première étape. Sur GitHub Pages, tout le monde peut lire la page.
7. **Pendant un geste, la pendule est-elle arrêtée par défaut ?** Tes décisions laissent le choix avant chaque partie, le `CLAUDE.md` préparé te demande de confirmer le défaut, et la section « Architecture » ne parle que d'une pendule arrêtée. Défaut : le choix existe, et la pendule est arrêtée si on ne touche à rien. Ce que ça change : le réglage de départ, qui s'inverse.

## Éléments cités

- Le document de cadrage, archivé tel quel sous `memory/archives/cadrage.md` : ce que le projet veut, d'où l'agent tire les faits « supposés » et le backlog de départ.

## Où regarder

- Le document de cadrage : [cadrage.md](../archives/cadrage.md).

À y lire : « Le besoin », « Décisions », « Architecture » et « CLAUDE.md du
nouveau dépôt », d'où viennent les questions 5 à 7. À vérifier : que chaque
défaut te convient.

## Options

- **Accepter tous les défauts** : effort nul ; risque faible, chaque défaut
  reste « supposé » et se corrige plus tard ; réversible.
- **Répondre question par question** : quelques minutes ; le départ suit ce
  que tu veux ; réversible.
- **Refuser les défauts** : effort nul maintenant ; risque, le départ attend
  ces réponses, chaque question restant ouverte ; réversible.

## Conséquences

Si tu valides les défauts, l'agent les applique, marqués « supposés ». Si tu
réponds autrement, l'agent consigne ton texte exact et l'applique. Si tu
refuses les défauts (`refuser`), chaque question reste ouverte, au backlog.
Si les questions ne se comprennent pas (`contexte-insuffisant`), l'agent
les réécrit. Sans réponse, les défauts s'appliquent, marqués
« supposés », et la demande reste en file pour que tu y reviennes.

## Recommandation

Valider, sauf si une réponse ne te convient pas : seule la question 6 engage un
service extérieur. Vérifié : ce que dit ton document, et ses deux contradictions.
Supposé : que le `CLAUDE.md` préparé dit ta dernière intention sur GitHub Pages.

## Réponses possibles

- `valider` — tous les défauts s'appliquent, marqués « supposés ».
- `reponses` — le texte de ta réponse donne les réponses, question par question ; l'agent le consigne tel quel.
- `refuser` — aucun défaut ne s'applique : chaque question reste ouverte, au backlog.
- `contexte-insuffisant` — la demande revient à l'agent, qui la réécrit en une demande qui la remplace.
