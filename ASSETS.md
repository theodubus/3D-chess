# Les fichiers venus d'ailleurs

## `src/scene/assets/player.glb` : le corps des deux joueurs

- **Source** : « Universal Animation Library [Standard] », de Quaternius, téléchargée le 29 décembre 2026 de
  <https://opengameart.org/content/universal-animation-library>, page du compte de l'auteur, `quaternius`. Fichier
  d'origine : `Godot/AnimationLibrary_Godot_Standard.glb`, 6 671 104 octets, SHA-256
  `1b7bf67866360665426bb99e4c71bd619f19b408453c24e30f0c3071601eee5c`.
- **Licence**, lue dans le `License.txt` de l'archive : CC0 1.0, domaine public,
  <https://creativecommons.org/publicdomain/zero/1.0/>. Elle n'exige pas de citer l'auteur ; on le fait quand même.
- **Ce qui en est gardé** : la maille `Mannequin`, ses deux matières, son squelette entier, et la première image de
  l'animation `Sitting_Idle_Loop`, écrite comme pose des os. Le reste des 46 animations et les coordonnées de texture,
  qu'aucune texture n'utilise, sont jetés ; normales et poids passent sur un octet, les positions s'arrondissent au
  seizième de millimètre, et tout est réduit de 8 %, à la taille d'un joueur d'un mètre soixante-huit.
- **Poids** : 278 308 octets, au lieu de 6 671 104.
- **Le refaire**, à l'octet près : `node scripts/models/player.ts <AnimationLibrary_Godot_Standard.glb>`, qui refuse une autre
  source que celle-ci. Son empreinte : SHA-256 `973d6174410db1eddec5e25b4d4b78066ad7c9d0ed1447527b61a50809e31bdd`.
- Ses couleurs se choisissent dans `src/scene/players.ts`, pas dans le fichier.
