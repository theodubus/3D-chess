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
- **Ce qui en est changé** : les deux phalanges de chaque pouce, élargies du côté du dos de la main et de l'ongle, et aplaties
  au bout (ADR-0031). Le modèle leur donnait la largeur d'un doigt.
  Leurs deux anneaux bruns, reculés de douze et huit millimètres jusque sur leurs articulations, avec le bord des coques
  claires qui les entourent (ADR-0032).
  La longueur et la base de chaque doigt, et le volume des deux paumes, repris de la main ci-dessous (ADR-0033).
- **Poids** : 388 148 octets, au lieu de 6 671 104.
- **Le refaire**, à l'octet près : `node scripts/models/player.ts <AnimationLibrary_Godot_Standard.glb> <generic-hand>`, qui
  refuse d'autres sources que celles d'ici. Son empreinte : SHA-256
  `999fc367c3429e96fb3688f10af620553a65d5462ba374814bc0f554b88c688c`.
- Ses couleurs se choisissent dans `src/scene/players.ts`, pas dans le fichier.

### Le volume de ses paumes

- **Source** : le modèle « generic-hand » du projet WebXR Input Profiles, <https://github.com/immersive-web/webxr-input-profiles>,
  pris sur npm le 31 décembre 2026 : `npm pack @webxr-input-profiles/assets@1.0.20`, puis `dist/profiles/generic-hand/`. SHA-256 de
  `left.glb` : `bc67783144944ea1cda54d9247885825ea5fb9d4651469fe7d00be517a5c2b87` ; de `right.glb` :
  `291790c14f7f88a7f9bd35330c47392ed8e8d395ae6728f4bb7089f1bc1f2b96`.
- **Licence**, lue dans le paquet : MIT, « Copyright (c) 2019 Amazon ». Elle demande que son texte suive toute copie : il est dans
  `src/scene/assets/player-license.txt`, et le script l'écrit aussi dans `player.glb`, que la page télécharge. Théo l'a acceptée
  (D-0023).
- **Ce qui en est gardé** : aucun de ses points. La paume du modèle, coupée plus fin, prend la forme de la sienne.
