<!-- socle: couche=demandes zone=publique -->
# D-0008 — Porter à 85 % le seuil d'usage de la semaine

> date : 2026-12-29

## Décision demandée

Accepter le changement que tu as commité sur ta branche `theodubus-patch-1` : les sessions
programmées pourront partir jusqu'à 85 % de ta limite d'usage de la semaine, au lieu de 75 %.

## Contexte

**Le projet.** 3D-chess est une page web en 3D où deux personnages stylisés, assis à une table,
joueront une partie d'échecs en déplaçant les pièces à la main.

**Le chantier.** L'agent travaille par sessions qui s'enchaînent seules : chacune, avant de finir,
programme la suivante. Le 29 décembre 2026, tu as demandé que le seuil de la semaine passe à 85 %,
et tu as fait le changement toi-même, l'agent n'ayant pas le droit d'écrire dans ce fichier.

**La question.** Le fichier changé est la politique d'autonomie, qui dit ce que l'agent fait seul.
Le socle, l'outil qui contrôle son travail, demande que tu valides sur pièce le contenu exact avant
que l'agent réunisse ta branche à la sienne.

Le changement ajoute deux lignes à la fin du fichier : `[handoff]`, puis `week_ceiling = 85`. Quand
l'usage de la semaine plus le coût estimé du travail suivant passe ce seuil, la session suivante
attend la remise à zéro de la semaine au lieu de partir.

## Éléments cités

- `.socle/policy.toml` sha256:596d28c4922ce7e8

## Où regarder

- [Ton changement, comparé à `main`](https://github.com/theodubus/3D-chess/compare/main...theodubus-patch-1) :
  vérifier que seules ces deux lignes s'ajoutent.

## Options

- **Valider** : aucun effort ; le risque est qu'il te reste moins d'usage en fin de semaine pour tes
  autres projets ; réversible, en changeant le nombre.
- **Refuser** : le seuil reste à 75 % ; aucun risque ; réversible.

## Conséquences

Si tu valides, l'agent réunit ta branche à la sienne et le seuil vaut dès la fusion. Si tu refuses,
rien ne change et ta branche peut être supprimée. Sans réponse, le seuil reste à 75 %, et le travail
avance quand même.

## Recommandation

Valider : c'est ce que tu as demandé. Vérifié : ta branche ne change rien d'autre. Supposé : que ce
réglage ne doit valoir que pour ce projet, le seul qu'il touche.

## Réponses possibles

- `valider` — le seuil de 85 % entre dans la politique.
- `refuser` — le seuil reste à 75 %.
- `contexte-insuffisant` — la demande revient à l'agent, qui la réécrit en une demande qui la remplace.
