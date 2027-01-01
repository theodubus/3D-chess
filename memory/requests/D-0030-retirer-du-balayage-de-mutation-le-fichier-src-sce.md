<!-- socle: couche=demandes zone=publique -->
# D-0030 — Retirer du balayage de mutation le fichier src/scene/settings.ts, qui n'a rien à abîmer

> date : 2027-01-01

## Décision demandée

Retirer `src/scene/settings.ts` de la liste des fichiers que le contrôle hebdomadaire des essais doit noter, parce qu'il ne contient rien que ce contrôle puisse noter.

## Contexte

**Le projet.** Une page web en 3D où deux personnages assis à une table jouent une partie d'échecs à la main, pour qui veut regarder une partie ; son code est vérifié par des essais automatiques.

**Le chantier.** Chaque mardi, un contrôle abîme exprès les lignes du code une à une et regarde si un essai le remarque : c'est le balayage de mutation. Chaque fichier y a un plafond, le nombre de lignes abîmées qu'on accepte de voir passer. Le 31 décembre, tu as retenu la réparation de ce contrôle, qui s'arrêtait sans résultat. Il va maintenant au bout, en 4 h 09 ; les essais qui manquaient à dix fichiers sont écrits, et il reste ce seul fichier.

**La question.** Le fichier `src/scene/settings.ts` décrit la forme des réglages de la page et lit leurs valeurs dans un autre fichier. Il n'a donc aucune ligne à abîmer, et le contrôle dit de lui : « aucun résultat — le balayage n'a pas tourné sur ce module ». C'est vrai depuis la création du fichier, le 29 décembre ; son plafond de zéro avait été écrit sans mesure.

Tant que le fichier est dans la liste, le contrôle est rouge chaque semaine et ouvre un ticket sur GitHub, même si tous les essais sont bons : on finirait par ne plus le regarder. Retirer une ligne de cette liste assouplit un garde-fou, et ta règle veut que l'agent te le demande. La clé à retirer : `mutation.caps."src/scene/settings.ts".max`, dans `.socle/guardrails.toml`.

## Éléments cités

- B-0030@b6e9ada8 — le besoin : que le balayage de mutation aille au bout et mesure les fichiers des deux joueurs.
- B-0052@b8ffc21c — le défaut du socle à signaler : il ne distingue pas un fichier sans rien à abîmer d'un fichier oublié.

## Où regarder

- Le fichier, cinquante lignes, à parcourir : des descriptions, et une seule ligne de code, la dernière, qui ne fait que nommer les valeurs lues ailleurs : [src/scene/settings.ts](https://github.com/theodubus/3D-chess/blob/c37f14869a5bd800dad2eac11c0f6bfe2857b0cf/src/scene/settings.ts)
- La liste des plafonds, à la section `[mutation.caps]` : [.socle/guardrails.toml](https://github.com/theodubus/3D-chess/blob/c37f14869a5bd800dad2eac11c0f6bfe2857b0cf/.socle/guardrails.toml)

## Options

- **Retirer la ligne.** Effort : une ligne. Risque : presque nul. Si ce fichier reçoit un jour une fonction, un autre contrôle, lancé à chaque envoi, exige de remettre sa ligne. Réversible : on la remet sans rien demander.
- **Attendre que le socle sache faire la différence.** Effort : aucun ici. Risque : le contrôle reste rouge chaque semaine d'ici là, et un vrai problème s'y perdrait. Réversible.

## Conséquences

- Si tu valides : l'agent retire cette ligne, et elle seule.
- Si tu refuses : rien ne change, et le contrôle reste rouge chaque mardi à cause de ce fichier, jusqu'à ce que le socle soit corrigé.
- Sans réponse avant mardi 5 janvier, 3 h 23 : le contrôle de ce jour-là sera rouge et ouvrira un ticket ; rien ne casse dans la page ni dans le travail en cours.

## Recommandation

Retirer la ligne.

Vérifié : l'outil, lancé sur ce seul fichier le 1er janvier, n'y trouve rien à abîmer ; son histoire ne montre aucune version qui en ait eu ; et le contrôle qui exige chaque fichier de code dans la liste n'exige pas celui-ci, qui n'a aucune fonction.

Supposé : que ce fichier reste une simple description. Rien dans le backlog ne prévoit d'y mettre du code.

## Réponses possibles

- `valider` — l'agent retire la ligne de ce fichier
- `refuser` — la ligne reste, et le contrôle reste rouge
- `contexte-insuffisant` — la demande revient à l'agent, qui la réécrit en une demande qui la remplace.
