<!-- socle: couche=canonique zone=publique -->
# Mémoire canonique

L'état vérifié du projet : un fait par entrée, avec son statut et sa preuve.
Un fait ne change qu'avec une référence de preuve nouvelle ; réfuté, il est
barré et conservé. Lue à chaque session : elle reste sous son budget, et ce
qui n'a plus à être lu à chaque fois s'archive dans le journal.

## F-0001 — Le but : une page web où deux personnages stylisés jouent physiquement une partie d'échecs

> statut : supposé · source : fichier:memory/archives/cadrage.md#le-besoin · date : 2026-12-29

Un spectacle, pas un outil de jeu : assis à une table, ils déplacent les pièces à la
main. Hors du but : jouer plus fort, viser le photoréalisme, remplacer l'interface
de jeu du dépôt du moteur.

## F-0002 — La pile : three.js dans le navigateur, TypeScript et Vite, dépôt séparé de celui du moteur ; Godot écarté

> statut : supposé · source : fichier:memory/archives/cadrage.md#décisions · date : 2026-12-29

D1 et D6 du cadrage. Sans animateur humain, tout s'écrit en code et se revoit par un
lien ; Godot ne redeviendrait candidat qu'au niveau 3, avec Théo dans son éditeur.

## F-0003 — Licence AGPL-3.0-or-later ; code tiers compatible seulement, modèles et animations en CC0

> statut : supposé · source : fichier:memory/archives/cadrage.md#décisions · date : 2026-12-29

D2 du cadrage, comme le moteur. Code tiers admis : MIT, BSD, Apache-2.0, GPL-3.0,
AGPL-3.0 ; dans le doute, ne pas l'ajouter et demander. La licence d'un pack Quaternius
se lit sur sa page de téléchargement, pack par pack ; chaque modèle ou animation
ajouté se note dans un fichier `ASSETS.md`, à créer avec le premier : source, licence
lue, date.

## F-0004 — Deux modes : rejouer un PGN d'abord, puis ShallowRed contre lui-même en direct

> statut : supposé · source : fichier:memory/archives/cadrage.md#décisions · date : 2026-12-29

D3, D7 et D9 du cadrage. N'importe quel PGN, et quelques parties en exemple. D'autres
moteurs viennent plus tard. Humain contre moteur est gardé en tête, non prioritaire :
ne rien construire pour lui, ni rien qui l'empêche.

## F-0005 — Niveau de rendu visé : 2, deux joueurs assis ; le 3 se décide après avoir vu le 2

> statut : supposé · source : fichier:memory/archives/cadrage.md#le-rendu-par-niveau · date : 2026-12-29

D5 du cadrage. Chaque niveau reprend le précédent : rien ne s'écrit pour l'un qu'il
faudrait jeter au suivant. Au niveau 2, des gestes un peu mécaniques sont acceptés.

## F-0006 — Le moteur ne change jamais pour ce projet : l'UCI est la seule frontière

> statut : supposé · source : fichier:memory/archives/cadrage.md#claudemd-du-nouveau-dépôt · date : 2026-12-29

ShallowRed vit dans https://github.com/theodubus/chess ; un besoin de son côté se dit
dans une issue de ce dépôt. Le moteur WebAssembly et son transport se reprennent en
copie, à un commit épinglé noté en tête de fichier, avec les options de compilation
d'origine. La section « Le moteur » du document archivé donne les fichiers à lire, les
pièges de l'UCI et ce que la voie à fils exige de la page : la lire avant d'y toucher.

## F-0007 — La scène suit la partie, jamais l'inverse, et l'animation avance par pas fixes

> statut : supposé · source : fichier:memory/archives/cadrage.md#claudemd-du-nouveau-dépôt · date : 2026-12-29

Après chaque demi-coup, les pièces en 3D sont celles de chess.js, et un test le vérifie.
Prise, roque, promotion et prise en passant ont chacun leur geste. Les pas fixes font
que deux captures du même instant sont la même image.

## F-0008 — Pendule réglable et affichée ; pendant un geste, arrêtée ou non au choix, arrêtée par défaut

> statut : supposé · source : fichier:memory/archives/cadrage.md#décisions · preuve : D-0001 · date : 2026-12-29

D4 et D8 du cadrage. Théo a pris le défaut « arrêtée » aux questions de départ : la section
« Architecture » du document ne connaît, elle, que ce cas.

## F-0009 — Théo juge le rendu à l'œil, par un lien ; l'agent regarde d'abord ses propres captures

> statut : supposé · source : fichier:memory/archives/cadrage.md#claudemd-du-nouveau-dépôt · date : 2026-12-29

Chaque étape finit par un lien, ouvert sur téléphone comme sur ordinateur. Avant de le
donner, l'agent regarde une suite de captures à pas fixe, prise par Playwright. Un
panneau de réglages dans la page (caméra, lumières, vitesse) donne à Théo des valeurs
à renvoyer, qui entrent dans un fichier de configuration versionné.

## F-0010 — Les règles de travail du cadrage : tests, positions d'échecs, langue, heure, fusion

> statut : supposé · source : fichier:memory/archives/cadrage.md#claudemd-du-nouveau-dépôt · date : 2026-12-29

Les tests s'écrivent avec le code. Une position d'échecs de test se construit et se
vérifie avec chess.js, jamais par raisonnement. Commentaires en français, code et
identifiants en anglais. Heures à l'heure de Paris. Fusion en `merge`, jamais en
`squash`. L'état d'une CI, d'un déploiement ou d'une licence s'interroge avant de se
dire.

## F-0011 — La page se publie sur GitHub Pages, lisible de tous

> statut : supposé · source : D-0001 · date : 2026-12-29

Théo a pris ce défaut aux questions de départ : là où le cadrage se contredit, c'est la
publication à chaque étape qui vaut.

## F-0012 — Livraison : une seule pull request ouverte à la fois, que l'agent fusionne lui-même

> statut : mesuré · preuve : commit:9018047

Chaque lot fini s'ajoute à la pull request ouverte. L'agent la fusionne lui-même, sa CI verte et sa
revue faite, puis attend la publication de la page : Théo le permet (D-0003, D-0004), la politique
aussi depuis le commit:f60dcac. Il ne demande donc jamais à Théo de la fusionner.

## F-0013 — Le niveau 2 est accepté, et le projet passe au niveau 3

> statut : validé · validation : D-0026 · date : 2026-12-31

Il succède à F-0005@8bf6c3d2, qui remettait ce choix à la vue du niveau 2. L'ordre des étapes du niveau 3 est celui de
D-0019 ; avant d'ouvrir son jalon, Théo dit pour chacune ce qu'il veut voir (D-0021, B-0023).

## F-0014 — Le niveau 3 se fait en quatre blocs, une étape à la fois, et ce qui s'ouvre aux autres vient après

> statut : validé · validation : D-0029 · date : 2026-12-31

Un premier décor (JA-0003), un premier personnage (JA-0004), la mise en scène (JA-0005), la variété (JA-0006) ; à part et
plus tard, les moteurs des autres et Lichess (JA-0007). Cet ordre remplace celui que dit F-0013@07563a71, tiré de D-0019.
Un décor et un personnage sont chacun une description que la scène lit.
