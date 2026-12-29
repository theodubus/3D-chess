<!-- socle: couche=backlog zone=publique -->
# T-0004 — L'échiquier et les trente-deux pièces sont posés sur la table

> statut : fait · origine : J-2026-12-29-N · besoin : B-0002 · après : B-0001 · lu : backlog@ee18347e · ref : ce commit

Le plateau de huit cases sur huit, ses bords, et les pièces dans leur position de départ,
à l'échelle de la table. Cinq pièces se tournent en code, par profils de révolution. Le
cavalier demande un modèle, dit le cadrage : chercher d'abord un modèle CC0, dont la
licence se lit sur sa page et se note dans `ASSETS.md` ; si aucun hôte utile n'est
autorisé, le nommer à Théo, et poser en attendant un cavalier découpé en code. Les pièces
se rangent dans des objets séparés et nommés : le bras du niveau 2 ira les chercher.

## Fait quand

- [x] un test vérifie, case par case, que les pièces de la scène sont celles de la position de départ de chess.js, chacune centrée sur sa case et posée sur le plateau
- [x] un test vérifie que a1 est une case sombre, à la gauche des blancs
- [x] des captures regardées, sur ordinateur et téléphone, montrent six formes de pièces qu'on distingue, dans les deux couleurs
