<!-- socle: couche=backlog zone=publique -->
# T-0023 — Poser sur la table une pendule qui montre le temps des deux joueurs

> statut : fait · origine : J-2026-12-29-BD · besoin : B-0003 · lu : backlog@4b073a78 · ref : J-2026-12-29-BO

La pendule affichée dans la scène (D8 du cadrage) : un objet sur la table, deux cadrans, le temps de chaque joueur,
et lequel des deux tourne. Lisible depuis les deux vues de `src/scene/settings.json`, sur un téléphone compris.

La place est comptée : les pièces prises occupent les deux côtés de l'échiquier (ADR-0007), et les mains des deux
joueurs assis se poseront plus loin, vers 39 centimètres du centre (B-0004). Le milieu d'un côté reste libre. La
page ne dessine que si quelque chose bouge : une pendule qui tourne fait bouger l'image une fois par seconde.

## Fait quand

- [x] un test lit sur la pendule le temps qu'on lui donne, et quel côté tourne ; elle ne touche ni pièce prise ni échiquier
- [x] l'agent a regardé des planches des deux vues, au format d'un téléphone et d'un ordinateur, et les chiffres s'y lisent
- [x] Théo a reçu l'image de la pendule, avant que T-0024 commence (D-0015)
