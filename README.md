# 3D-chess

Une page web où deux personnages stylisés, assis à une table, joueront une partie
d'échecs en 3D. Pour l'instant, l'échiquier rejoue seul une partie, pièce par pièce :
une partie célèbre choisie dans la page, ou n'importe quel PGN collé ou ouvert. La caméra se
tourne au doigt ou à la souris ; vue, lumières et geste se règlent dans la page. Leurs
valeurs de départ sont dans `src/scene/settings.json` ; celles du geste, tant qu'il n'en dit
rien, dans `src/scene/carry.ts`. Le panneau « Réglages » dit de quand date la version ouverte, et la
page prévient quand une plus récente est en ligne.
<https://theodubus.github.io/3D-chess/>

Avec Node 22.12 ou plus récent : `npm ci`, puis `npm run dev`. Chaque fusion dans `main`
publie la page, une fois les contrôles de `.github/workflows/project.yml` passés.

Licence : [AGPL-3.0-or-later](LICENSE). Celles du code embarqué dans la page sont publiées
avec elle, dans `licences.txt`.
