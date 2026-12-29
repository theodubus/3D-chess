<!-- socle: couche=backlog zone=publique -->
# T-0022 — Mener une partie en direct, pendule comprise, sans connaître la scène ni le moteur

> statut : fait · origine : J-2026-12-29-BD · besoin : B-0003 · lu : backlog@4b073a78 · ref : J-2026-12-29-BP

Dans `src/game/`, sans three.js ni WebAssembly : un meneur propre au direct, avec les trois verbes de la scène
(ADR-0004@2c8e45b9), qui demande un coup, le joue par ses gestes, puis passe à l'autre. La pendule s'arrête
pendant un geste, ou tourne, au choix d'avant la partie ; arrêtée par défaut (F-0008@495a6805). Le temps se compte
en pas de l'animation ou au temps mesuré : à trancher par une ADR, un geste devant garder ses pas fixes.

À décider aussi : un moteur qui joue les deux camps, ou deux. Un seul suffit sans réflexion anticipée et prend
moitié moins de mémoire sur un téléphone ; deux ressemblent à deux joueurs, et serviront à d'autres moteurs.
La partie finit par mat, pat, matériel insuffisant, triple répétition, cinquante coups, ou au temps.

La pendule du moteur est déjà copiée, `vendor/shallowred/src/GameClock.ts`, sans son test, qui dépend de l'interface de
l'autre dépôt (ADR-0013) : ce que le meneur en emploie se teste ici.

## Fait quand

- [x] avec un faux moteur, une partie entière se joue ; après chaque demi-coup, la scène égale chess.js, par un test
- [x] les deux comportements de la pendule pendant un geste, l'incrément et la chute au temps sont testés
- [x] chaque fin de partie est testée, sur une position construite et vérifiée par chess.js
- [x] une erreur du moteur, un coup illégal compris, arrête la partie en le disant, sans rien laisser tourner
