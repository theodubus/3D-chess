<!-- socle: couche=decisions zone=publique -->
# ADR-0004 — La lecture d'une partie mène la scène par trois verbes, et la page ne joue que la première partie d'un PGN

> statut : acceptée · date : 2026-12-29 · lu : decisions@a711f76a

## Contexte

T-0007@5a6921b3 demande lecture, pause, pas à pas, vitesse et PGN collé ou ouvert. La scène ne
sait jouer qu'un geste (ADR-0003@9411f757), et `src/game/` ne la connaît pas
(ADR-0001@de2c197e). Restait à choisir que faire d'un fichier de plusieurs parties, et des
commentaires de suite que chess.js refuse.

## Décision

- La lecture vit dans `src/game/playback.ts` et mène la scène par trois verbes : `show` pose une
  position, `begin` commence un geste, `step` l'avance. `src/ui/` y branche les commandes.
- La pause arrête l'image où elle est, comme une vidéo. Un pas en avant joue un coup puis
  s'arrête ; un pas en arrière revient d'un coup, sans animation. Relancer une partie finie la
  reprend au début.
- La page joue la première partie d'un texte qui en contient plusieurs, et le dit. `readPgn`, lui,
  n'en lit toujours qu'une et refuse la suite.
- Commentaires et variantes deviennent des espaces avant chess.js : les parties analysées de
  lichess se lisent, et un message d'erreur cite toujours la bonne ligne et la bonne colonne.
- Les images ne se demandent que tant que quelque chose bouge.

## Conséquences

Le mode en direct (B-0003@fce29415) aura son propre meneur, avec les mêmes trois verbes. Garder les
commentaires pour les montrer demanderait de les lire avant de les effacer. Chacun de ces choix
se défait dans un seul fichier.
