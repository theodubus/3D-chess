# 3D-chess

Une page web où deux personnages stylisés, assis à une table, joueront une partie
d'échecs en 3D. Pour l'instant, l'échiquier rejoue seul une partie, pièce par pièce :
une partie célèbre choisie dans la page, ou n'importe quel PGN collé ou ouvert. La caméra se
tourne au doigt ou à la souris ; vue, lumières et vitesse se règlent dans la page, et leurs
valeurs de départ sont dans `src/scene/settings.json`.
<https://theodubus.github.io/3D-chess/>

Avec Node 22.12 ou plus récent : `npm ci`, puis `npm run dev`. Chaque fusion dans `main`
publie la page, une fois les contrôles de `.github/workflows/project.yml` passés.

Licence : [AGPL-3.0-or-later](LICENSE). Celles du code embarqué dans la page sont publiées
avec elle, dans `licences.txt`.
