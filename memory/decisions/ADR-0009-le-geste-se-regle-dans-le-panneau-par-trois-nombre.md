<!-- socle: couche=decisions zone=publique -->
# ADR-0009 — Le geste se règle dans le panneau par trois nombres, facultatifs dans le fichier

> statut : acceptée · date : 2026-12-29 · lu : decisions@074659d0

## Contexte

Théo veut régler lui-même le geste et renvoyer les valeurs (D-0010@c04c869b, T-0013@5d51fd16). Or
la hauteur et le rythme sont des constantes du code (ADR-0006@cfb4d352), et le panneau ne règle que
la vue, les lumières et une vitesse d'ensemble (ADR-0005@f9410f5d).

## Décision

- Trois réglages, dans un dossier « Geste » du panneau. « Hauteur (mm) » : de combien une pièce passe
  au-dessus de ce qu'elle survole, de 2 à 40. « Saisie (s) » : le temps pour la prendre et la poser,
  de 0,1 à 1. « Vitesse du trajet » : combien de fois plus vite va le reste du geste, de 0,5 à 4.
- Ils s'appellent `hand` dans `src/scene/settings.json`, et y sont facultatifs : un fichier qui n'en
  dit rien garde le geste d'aujourd'hui, 8 mm, 0,35 seconde et une vitesse de 1. Les réglages que Théo
  a déjà copiés restent donc bons. La copie n'écrit `hand` que si le fichier l'avait, ou si Théo en a
  changé une valeur.
- Le trajet porte la main qui le fait. La scène la lit au début de chaque geste : la changer change le
  geste suivant, jamais celui en cours. Les deux pièces d'une prise suivent la même.
- Le trajet ne ralentit pas au-delà de deux fois, et non de quatre comme prévu d'abord. Rien ne se
  touchait à un quart de la vitesse, mais préparer une prise y arrêtait l'image jusqu'à trois quarts
  de seconde, le calcul pourtant allégé. « Vitesse des gestes » permet toujours un ralenti de quatre
  fois, sans ce coût.
- Les tests de la page et du panneau ont leurs propres réglages, `src/scene/settings.test.json`. Ceux
  qui gardent l'échiquier entier dans l'image lisent toujours le vrai fichier.

## Conséquences

Les valeurs de Théo entrent dans `src/scene/settings.json` telles qu'il les renvoie. L'écart entre les
deux pièces d'une prise, et le moment où l'autre part au plus tard, restent des constantes de
`src/scene/carry.ts` (ADR-0008@fee18262) : il pourra les demander. Pour revenir en arrière, un commit
inverse suffit ; un `hand` resté dans le fichier serait alors sans effet.
