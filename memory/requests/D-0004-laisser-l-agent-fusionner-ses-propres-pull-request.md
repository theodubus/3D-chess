<!-- socle: couche=demandes zone=publique -->
# D-0004 — Laisser l'agent fusionner ses propres pull requests

> date : 2026-12-29

## Décision demandée

Accepter le changement que tu as commité sur ta branche `theodubus-patch-1` : l'agent
pourra fusionner lui-même ses pull requests.

## Contexte

**Le projet.** 3D-chess sera une page web en 3D où deux personnages stylisés, assis à une
table, jouent une partie d'échecs en déplaçant les pièces à la main.

**Le chantier.** Le socle, l'outil qui garde la mémoire du projet et contrôle le travail de
l'agent, est installé depuis le 29 décembre 2026. Le même jour, tu as accepté les défauts
des questions de départ, sauf un : tu veux que l'agent puisse fusionner. Reste à écrire le
premier code, le squelette de la page.

**La question.** Ta permission ne suffit pas : le socle refuse la fusion à l'agent tant que
la politique d'autonomie, le fichier qui dit ce qu'il fait seul, ne l'admet pas. Tu as fait
ce changement. Le fichier étant protégé, le socle demande que tu le valides sur pièce avant
que l'agent le réunisse à sa branche.

Le changement tient en une ligne : celle qui commence par `tools` n'est plus en commentaire.
Elle liste les outils externes interdits à l'agent, et la fusion n'y figure pas. L'agent ne
fusionnera que sa propre pull request, sa CI verte, la revue du travail faite, et sans
demande en attente sur son contenu.

## Éléments cités

- `.socle/policy.toml` sha256:35643c1076769931

Ce fichier est la politique d'autonomie, à l'état où ton commit la met.

## Où regarder

- [Ton changement, comparé à `main`](https://github.com/theodubus/3D-chess/compare/main...theodubus-patch-1) :
  vérifier qu'une seule ligne change, celle de `tools`.

## Options

- **Valider** : aucun effort ; l'agent fusionne sans t'attendre, donc un travail qui ne te
  plaît pas peut entrer dans `main` avant que tu l'aies vu ; réversible, en remettant le
  dièse devant la ligne, et chaque fusion se défait par un commit inverse.
- **Refuser** : tu fusionnes chaque pull request toi-même ; aucun risque nouveau, mais le
  travail attend ton passage ; réversible.

## Conséquences

Si tu valides, l'agent réunit ta branche à la sienne, et fusionne ses pull requests dès que
ce changement est dans `main`. Si tu refuses, rien ne change et ta branche peut être
supprimée. Sans réponse, tu continues à fusionner, et le travail avance quand même.

## Recommandation

Valider : c'est ce que tu as demandé deux fois. Vérifié : ta branche ne change que cette
ligne, et `main` exige la CI du socle avant toute fusion. Supposé : que tu acceptes de
découvrir un travail déjà fusionné.

## Réponses possibles

- `valider` — le changement entre dans la politique, et l'agent fusionne ses pull requests.
- `refuser` — la politique reste telle quelle, et tu fusionnes toi-même.
- `contexte-insuffisant` — la demande revient à l'agent, qui la réécrit en une demande qui la remplace.
