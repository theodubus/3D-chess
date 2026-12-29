<!-- socle: couche=decisions zone=publique -->
# ADR-0005 — Une vue est une direction et un rayon, tournée par OrbitControls, et ses réglages vivent dans un fichier versionné

> statut : acceptée · date : 2026-12-29 · lu : decisions@0afee922

## Contexte

T-0009@4db91100 demande une caméra qu'on tourne à la main, deux vues, « loin » et « près »
(D-0005@df3f6ca9, D-0006@001f4dab), et un panneau dont Théo renvoie les valeurs. Des valeurs
réglées sur son téléphone doivent valoir aussi sur un ordinateur, dont l'image n'a pas la même
forme.

## Décision

- Une vue est une direction (deux angles), un rayon et un point visé. Le rayon est celui de la
  boule qui tient tout juste dans l'image : la distance s'en déduit pour chaque écran, et une
  image qui change de forme garde sa vue.
- `OrbitControls`, livré avec three.js, lit la souris et les doigts. Le point visé reste à la
  hauteur des pièces et la caméra au-dessus de lui : elle ne passe donc jamais sous la table, ni à
  travers elle, ni dans les pièces posées.
- Tous les réglages vivent dans `src/scene/settings.json`. Le panneau, lil-gui, les copie entiers
  dans ce format, la vue du moment à la place de la vue de près.
- La vitesse du panneau est celle de la main ; celle des commandes la multiplie.

## Conséquences

Regarder d'en dessous est impossible, et s'approcher s'arrête à 40 cm. Pour régler la vue « loin »,
Théo le dit en envoyant ses valeurs : la copie ne sait pas laquelle des deux il visait. Quand les
joueurs s'assiéront (B-0004@98d430ec), la vue de loin s'élargira par son seul rayon. Le lent mouvement est à
zéro au départ, une partie se suivant mieux d'un point fixe.
