<!-- socle: couche=decisions zone=publique -->
# ADR-0016 — La partie en direct se mène par les commandes de la lecture, et finie, se rejoue comme un PGN

> statut : acceptée · date : 2026-12-29 · lu : decisions@a61faf98

## Contexte

T-0024@2c542ab8 met la partie en direct dans la page, et laisse deux choix : ce que deviennent « coup précédent » et « coup
suivant » pendant qu'elle se joue, et si elle se rejoue une fois finie. La page ne dessinait que ce qui bouge ; or le moteur
répond quand il veut.

## Décision

- Pendant la partie, « Lecture », « Pause » et la vitesse la mènent, comme elles mènent la lecture (ADR-0004@2c8e45b9). Début,
  coup précédent et coup suivant sont éteints : on ne revient pas sur une partie qui se joue. « Arrêter la partie » prend
  la place des deux boutons qui ouvrent un volet.
- **Finie, la partie passe à la lecture**, à son dernier coup, et se rejoue comme un PGN. La page dit le résultat et sa raison ;
  la pendule reste sur la table, à ses derniers temps, jusqu'au choix d'une autre partie.
- La cadence se choisit parmi celles du moteur, 2 minutes et 1 seconde par coup au départ : un coup toutes les trois ou
  quatre secondes. La cadence habituelle du moteur, 5 minutes et 3 secondes, en fait attendre dix.
- **« En direct » n'apparaît que si `engine/modules.json` se lit** : une page construite sans moteur ne le propose pas
  (ADR-0012@faf61931). Ce fichier donne la taille des modules, donc la part téléchargée : celle qu'annonce le serveur est
  celle du fichier compressé.
- Fermer le volet, ou ouvrir l'autre, renonce au lancement : le moteur qui arrive ensuite est arrêté. Le téléchargement
  continue, et sert au lancement suivant. Chaque partie a son moteur, arrêté avec elle.
- Une image se demande tant que la partie dure, mais ne se dessine que si une pièce, la caméra ou un temps affiché
  a changé : une fois par seconde pendant une réflexion.
- `npm run check:game` joue une partie entière dans la page construite, par chaque voie du moteur (ADR-0013@c66d8c6d), et
  la CI le lance. Il n'ajoute rien à la page : il l'écoute par les messages de ses Workers, et par l'annonce que three.js
  fait de sa scène aux outils qui l'inspectent.

## Conséquences

Quitter ou recharger la page perd la partie : elle ne se garde ni ne s'exporte. Pour revoir un coup pendant le direct, il
faudrait une lecture à côté du meneur, qui reprendrait la scène ensuite. Changer la cadence de départ, c'est changer
une constante de `src/ui/live-panel.ts`.
