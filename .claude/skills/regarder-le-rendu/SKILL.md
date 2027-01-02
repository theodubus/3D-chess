---
name: regarder-le-rendu
description: Mesurer par une commande tous les mouvements des joueurs, obtenir la planche d'images d'un coup, ou des captures de la page entière au format d'un téléphone et d'un ordinateur, puis les regarder. À utiliser après tout changement de la scène, d'un geste ou de la page, avant de dire qu'il est bon et avant de montrer quoi que ce soit à Théo.
---

# Regarder le rendu

Trois commandes, sur l'arbre tel qu'il est : rien à construire, aucun serveur à lancer. Chacune rend la main en
quelques secondes. Les deux qui font des images ouvrent un Chromium déjà installé et écrivent dans `captures/`, que git
ignore.

## Avant chaque lien : les pires mouvements

```sh
npm run -s look:motion
```

Elle joue les parties d'exemple sans les dessiner et nomme, pour chaque mesure, les demi-coups qui passent sa limite : une
tête, un dos ou une main qui revient sur ses pas, trop de vitesse, un coude levé, un poignet ou un doigt cassé. Chaque
ligne finit par les options de la planche à demander ; `--played` en plus la montre comme la mesure l'a vue, la partie
jouée depuis le début, les mains là où elles étaient. `--most 30` en écrit trente par mesure au lieu de huit, `--game 4`
ne joue que celle-là. Les mesures et leurs limites sont dans `scripts/look/motion.ts`.

Aucun lien ne part à Théo tant qu'un demi-coup nommé n'est ni corrigé, ni regardé en planche et écarté au journal, avec sa
raison : un chiffre n'est pas toujours un défaut qui se voit.

## Un mouvement : la planche d'un demi-coup

```sh
npm run -s look:sheet -- --game 4 --ply 9 --tiles 8 --out captures/promotion.png
```

Les images se lisent de gauche à droite, à pas fixe, la première au départ du geste et la dernière à son arrivée ; la
commande dit le coup joué et sa durée. `--game` est le rang de la partie dans `src/game/examples.ts`, compté depuis
0, et `--ply` le demi-coup, compté depuis 1. La 4 réunit les coups spéciaux ; `--pgn <fichier>` en prend une autre.

Le cadre : `--view far` ou `near`, la vue d'un bouton de la page ; `--azimuth`, `--elevation`, `--radius`, `--x` et `--z`
en changent une valeur, dans les unités de `src/scene/settings.ts` ; une valeur négative s'écrit `--x=-0.3`. `--clock
299,754,b` pose la pendule : 4:59 aux blancs, 12:34 aux noirs, et celui qui réfléchit. L'image : `--width` et `--height`, la taille d'une
vignette, `--columns`, leur nombre par ligne. Une seule vignette se demande par `--tiles 1`.

Les deux joueurs sont assis et jouent à la main. `--after 1` prolonge la planche d'une seconde, le temps que les mains
rentrent ; `--before 19` les fait d'abord attendre dix-neuf secondes, et leur main gauche change de place. `--alone` les
retire, et les pièces se déplacent seules ; `--plain` retire le salon, et laisse la table nue. Leurs gestes se voient de côté (`--azimuth 90`, `--radius 0.5`), un bras et ses
doigts de plus près, du côté où il joue.

Un défaut fin se cherche de près et de côté : au ras du plateau (`--elevation 12`) pour une hauteur, d'en haut
(`--elevation 89`) pour un chemin, avec un petit rayon autour du point visé.

## La page entière

```sh
npm run -s look:page -- --click '#pgn-open' --wait 0.5 --out captures/volet
```

Elle enregistre `captures/volet-telephone.png`, en Pixel 7, et `captures/volet-ordinateur.png`, en 1280 × 720. Avant
l'image, `--click <sélecteur>`, `--select <sélecteur>=<valeur>` et `--wait` se répètent et se jouent dans l'ordre
écrit ; `--wait` prend des secondes, ou le sélecteur d'un élément à attendre. Une erreur dans la console s'imprime, et la
commande échoue. `--url <adresse>` photographie une autre page que celle de l'arbre, `--scale 2` double la finesse de
l'image d'ordinateur, pour une image que Théo recevra.

## Ensuite

1. Ouvrir chaque image avec l'outil de lecture, et la regarder vraiment : ce qui se touche, ce qui se traverse, ce
   qui sort du cadre, ce qu'un texte cache. Une image enregistrée n'est pas une image regardée.
2. Un naturel de mouvement ne se juge pas sur une planche : elle montre un défaut, jamais son absence. Théo en juge,
   par un lien.
3. Noter au journal ce qui a été regardé et ce qu'on y a vu, sans garder les images dans le dépôt.
