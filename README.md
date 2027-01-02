# 3D-chess

Une page web où deux personnages stylisés, assis à une table, jouent une partie d'échecs en 3D, en déplaçant
les pièces à la main. Elle rejoue une partie célèbre, ou
n'importe quel PGN collé ou ouvert, et « En direct » fait jouer le moteur ShallowRed contre lui-même,
à la cadence choisie, une pendule sur la table. La caméra se
tourne au doigt ou à la souris ; vue, lumières et geste se règlent dans la page. Leurs
valeurs de départ sont dans `src/scene/settings.json` ; celles du geste, tant qu'il n'en dit
rien, dans `src/scene/carry.ts`. Le panneau « Réglages » dit de quand date la version ouverte, et la
page prévient quand une plus récente est en ligne.
<https://theodubus.github.io/3D-chess/>

Avec Node 22.12 ou plus récent : `npm ci`, puis `npm run dev`. Chaque fusion dans `main`
publie la page, une fois les contrôles de `.github/workflows/project.yml` passés.

La page embarque ShallowRed, le moteur d'échecs de <https://github.com/theodubus/chess>, sous la
même licence AGPL-3.0-or-later, et le télécharge à la première partie en direct. Il n'est pas versionné ici. `npm run engine`
le construit en WebAssembly depuis son dépôt, au commit que nomme `scripts/engine/pin.json`, et ne le
garde que s'il répond exactement comme son binaire ; il faut pour cela rustup et Node 22.18, et environ
deux minutes. Sans lui, la page ne propose pas le direct, et tout le reste marche. Pour changer de commit, changer ce fichier et relancer la
commande. `npm run check:engine` refuse une page construite sans ce moteur, et la publication en dépend.

Le code qui fait parler la page et le moteur vient du même dépôt, au même commit : `npm run engine` le recopie
sans le changer dans `vendor/shallowred/`, et `src/engine/connect.ts` s'en sert. Pour que le moteur ait
plusieurs fils, la page s'isole par un service worker, au prix d'une recharge à la toute première visite ; là où
c'est impossible, il tourne sur un seul fil. Trois essais le font répondre pour de vrai : `npm run check:transport`
dans Node, `npm run check:browser` dans la page construite, avec un Chrome déjà installé, et `npm run check:game`, qui
y joue une partie entière par chaque voie, en comparant à chaque coup la scène, chess.js et le moteur.

Pour voir un changement sans ouvrir de navigateur, `npm run look:sheet` enregistre les images d'un demi-coup côte à
côte, et `npm run look:page` la page entière au format d'un téléphone et d'un ordinateur, avec un Chrome déjà
installé. `npm run look:motion` mesure, sans rien dessiner, tous les mouvements des deux joueurs dans les parties
d'exemple, et nomme les pires demi-coups : à lancer avant de montrer une nouvelle version. Leurs options sont dans
`.claude/skills/regarder-le-rendu/SKILL.md`.

Le corps des joueurs vient d'un modèle de Quaternius, dans le domaine public, et la forme de leurs paumes d'une main de WebXR,
sous licence MIT : `ASSETS.md` dit d'où ils viennent et comment refaire le fichier. S'il ne se charge pas, les pièces se déplacent seules.

Ils jouent dans un salon, le soir : sa description est `src/scene/decor/salon.json`, et sa pièce, avec sa lumière déjà calculée,
`src/scene/assets/salon.bin`. Un autre décor s'ajoute par ces deux fichiers, sans toucher à la scène ; celui-ci manque-t-il, la table
est seule, comme avant.

Licence : [AGPL-3.0-or-later](LICENSE). Celles du code embarqué dans la page sont publiées
avec elle, dans `licences.txt`, et celles du moteur dans `engine/licences.txt` ; celle du modèle des joueurs est dans le modèle.
