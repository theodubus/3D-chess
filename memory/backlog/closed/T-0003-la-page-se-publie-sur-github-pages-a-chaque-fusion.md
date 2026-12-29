<!-- socle: couche=backlog zone=publique -->
# T-0003 — La page se publie sur GitHub Pages à chaque fusion

> statut : fait · origine : J-2026-12-29-F · besoin : B-0001 · lu : backlog@21b30624 · après : T-0001, B-0008 · ref : J-2026-12-29-O

Un workflow construit la page et la publie quand la branche par défaut change. L'adresse
attendue est https://theodubus.github.io/3D-chess/ : la page vit donc dans un
sous-dossier, dont ses liens tiennent compte.

Le workflow du projet le fait lui-même, après ses contrôles : la page publiée est celle
qu'ils ont jugée. Elle porte la licence du code tiers qu'elle embarque, `licences.txt`.

## Modèle de menace

Ce que la publication arrête : une page dont le lint, les types, un test ou la construction
échoue n'est jamais mise en ligne, même fusionnée malgré le rouge ; une pull request ne
publie rien ; les droits d'écriture sur le site ne vont qu'à une tâche qui n'exécute ni le
code du dépôt ni ses dépendances.

Ce qu'elle laisse passer : une page qui passe les contrôles mais s'affiche mal, qu'une
capture regardée montre seule ; une exécution ancienne relancée à la main, qui remet en
ligne une page d'avant ; une dépendance de construction malveillante, qui écrirait dans la
page ; une action de GitHub changée sous la même étiquette de version, comme partout dans
la CI.

## Fait quand

- [x] l'exécution qui suit la fusion a réussi, et l'adresse répond
- [x] la page publiée affiche la scène, une capture regardée le montre ; le journal le relève
- [x] Théo a le lien, à ouvrir sur téléphone et sur ordinateur
