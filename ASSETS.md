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

## `src/scene/assets/salon.bin` : le salon

Un `.glb` compressé par gzip, 2,9 Mo : la pièce et sa lumière, le mobilier, les images. Téléchargé le 2 janvier 2027 des sources
ci-dessous, toutes sous CC0 1.0, lue ce jour-là sur la page de chacune ; <https://polyhaven.com/license> vaut pour tout Poly Haven.

- **De Poly Haven**, <https://polyhaven.com>, allégés, reteints et remis à la taille de la scène : le fauteuil des joueurs,
  `GreenChair_01`, agrandi d'un cinquième ; leur table, `round_wooden_table_01`, dont le plateau rond devient un rectangle aux bords
  arrondis ; les coussins, `throw_pillows_01`, dans un tissu de `sofa_03` ; la bergère, `ArmChair_01` ; les cadres,
  `fancy_picture_frame_01`, avec sa toile, au-dessus du buffet, et `fancy_picture_frame_02` ; la tête du chat, `concrete_cat_statue` ;
  l'écorce des bûches, `bark_brown_01`.
- **De Quaternius**, « LowPoly House Interior Pack », <https://opengameart.org/content/lowpoly-house-interior-pack> : la cheminée, le
  buffet, la petite commode, le guéridon, les deux plantes et la poignée de la porte, recolorés.
- **Trois toiles du domaine public**, prises dans « 30 Authentic Medieval (or at least Old) Paintings », d'eleazzaar,
  <https://opengameart.org/content/30-authentic-medieval-or-least-old-paintings>, dont la liste nomme les fichiers de Wikimedia Commons :
  un paysage de Joachim Patinir, une cathédrale de Dommersen, « Le Coup de canon » de Willem van de Velde le Jeune.
- **Fait pour ce projet** : les murs, les bibliothèques et leurs livres, la porte, la fenêtre et sa vue, l'horloge, la banquette, les
  lampes, les bûches et les flammes, le corps et le pelage du chat, le tapis, le parquet, le papier peint, et toute la lumière.
