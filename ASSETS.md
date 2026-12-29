# Les fichiers venus d'ailleurs

## `src/scene/assets/player.glb` : le joueur assis

- **Source** : « Universal Animation Library [Standard] », de Quaternius, téléchargée le
  29 décembre 2026 de https://opengameart.org/content/universal-animation-library, page du compte
  de l'auteur, `quaternius`. Fichier d'origine : `Godot/AnimationLibrary_Godot_Standard.glb`,
  6 671 104 octets, SHA-256
  `1b7bf67866360665426bb99e4c71bd619f19b408453c24e30f0c3071601eee5c`.
- **Licence**, lue dans le `License.txt` de l'archive : CC0 1.0, domaine public,
  https://creativecommons.org/publicdomain/zero/1.0/. Elle n'exige pas de citer l'auteur ; on le
  fait quand même.
- **Ce qui en est gardé** : la maille `Mannequin`, ses deux matières, son squelette entier, et la
  première image de l'animation `Sitting_Idle_Loop`, écrite comme pose des os. Le reste des 46 animations et
  les coordonnées de texture, qu'aucune texture n'utilise, sont jetées ; normales et poids passent
  sur un octet, et les positions s'arrondissent au seizième de millimètre.
- **Poids** : 278 212 octets, au lieu de 6 671 104 ; compressé par gzip, 118 984 au lieu de
  2 409 745.
- **Le refaire** : `node slim-model.mjs <source.glb> Sitting_Idle_Loop src/scene/assets/player.glb`.
- Ses deux couleurs se choisissent dans `src/scene/rigged-player.ts`, pas dans le fichier.
