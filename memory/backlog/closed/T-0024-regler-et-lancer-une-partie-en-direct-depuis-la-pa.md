<!-- socle: couche=backlog zone=publique -->
# T-0024 — Régler et lancer une partie en direct depuis la page

> statut : fait · origine : J-2026-12-29-BD · besoin : B-0003 · lu : backlog@4b073a78 · après : T-0021, T-0022, T-0023 · ref : J-2026-12-29-BR

Dans la page, à côté de « Autre partie » : lancer une partie en direct, avec sa cadence et ce que fait la pendule
pendant un geste, réglés avant. Pendant la partie : la pause, la vitesse des gestes, l'arrêt. À la fin, le résultat
et sa raison. Le premier lancement télécharge 7 Mo : la page le dit, avec sa progression, et dit aussi un échec.
Sans module, le choix n'est pas proposé.

À décider : ce que deviennent « coup précédent » et « coup suivant » pendant le direct, et si la partie finie se
rejoue comme un PGN (conseillé : la lecture sait déjà le faire).

Vu par la revue de L-0011 : la page de développement répond à un module absent par `index.html`, avec le code 200. L'échec y
est alors une erreur de compilation, pas « n'a pas pu être téléchargé » ; GitHub Pages, lui, répond 404.

## Conception retenue avant le code, le 29 décembre ; ce qui en a été fait est dans ADR-0016

- **Où** : un bouton « En direct » à côté de « Autre partie », et son volet, bâti comme celui du PGN (`src/ui/pgn-panel.ts`) :
  la cadence (`TIME_CONTROLS` de `GameClock.ts`, toutes sous 99:59), ce que fait la pendule pendant un geste (« s'arrête » par
  défaut, ou « tourne »), « Commencer », « Fermer ». Ouvrir un volet ferme l'autre. Le refermer pendant le chargement
  annule : à l'arrivée du moteur, volet fermé, on l'arrête aussitôt.
- **Le moteur** : un module `player`, à écrire dans `src/engine/` sur le modèle de `scripts/transport/browser-entry.ts` : connexion, `UciSession`
  prête, puis `search` et `dispose`, qui conviennent au `Thinker` de `src/game/live.ts`. Une session par partie : elle n'envoie
  `ucinewgame` qu'à son départ. Un seul fil de calcul, le défaut de la session : la force n'est pas l'enjeu. `startPage` le
  reçoit en paramètre, pour qu'un test en donne un faux.
- **Proposé ou non** : `engine/modules.json` se lit à l'ouverture de la page ; absent, ou illisible (la page de
  développement répond `index.html`), le bouton reste caché. Il donne aussi la taille des modules, donc la progression :
  `download`, dans `src/engine/connect.ts`, compte ce qui passe. La taille annoncée par le serveur est celle du fichier
  compressé, elle ne sert pas. Les tests de `connect.ts` comptent ses requêtes : ne pas en ajouter là.
- **Pendant la partie** : « Lecture » et « Pause » mènent le direct ; la vitesse aussi ; début, coup précédent et coup
  suivant sont éteints ; « Arrêter » remplace les deux boutons des volets.
- **À la fin** : `Playback` charge `live.game` et va à son dernier coup, donc la partie se rejoue comme un PGN ; `#notice` dit le
  résultat et sa raison. La pendule reste sur la table avec ses derniers temps ; un PGN choisi la cache.
- **Dessiner** : tant que la partie dure, une image se demande toujours, mais ne se dessine que si une pièce bouge, si la caméra
  bouge ou si un temps affiché change ; `TableClock.show` a donc à dire s'il a changé quelque chose.

## Fait quand

- [x] la cadence et le comportement de la pendule se choisissent avant la partie, et des tests de la page les suivent jusqu'au meneur
- [x] le chargement, l'échec, l'arrêt et le résultat s'affichent, chacun testé
- [x] l'agent a regardé la page sur un téléphone et sur un ordinateur, avant, pendant et après une partie
