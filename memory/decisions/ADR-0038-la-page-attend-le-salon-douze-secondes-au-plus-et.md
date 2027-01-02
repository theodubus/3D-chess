<!-- socle: couche=decisions zone=publique -->
# ADR-0038 — La page attend le salon douze secondes au plus, et se découvre dès qu'on y joue

> statut : acceptée · date : 2027-01-02 · lu : decisions@3a0b2ffe

## Contexte

ADR-0037@3e8b9377 dit que la scène d'avant sert tant que le salon n'est pas là. Le code faisait autre chose : un fond uni, sans limite, sous lequel une partie pouvait se jouer sans être vue. La relecture l'a trouvé (J-2027-01-02-G@336c5ea5).

## Décision

**Un fond uni et « Le salon se prépare… », douze secondes au plus** : voir la table nue une seconde, puis tout changer, serait pire que d'attendre. C'est la feuille de style qui le retire (`#waiting`, `src/style.css`) : sans minuterie, et même si le script tarde.

**Il se lève dès qu'on lance ou qu'on avance une partie.** Les pièces se déplacent alors seules sur la table nue ; le salon et ses joueurs prennent leur place à leur arrivée, même au milieu d'un coup.

## Conséquences

Sur une connexion de moins de deux mégabits par seconde environ, la page montre d'abord la table nue, puis bascule.

Cette décision corrige aussi un chiffre de ADR-0037@3e8b9377 : le pire poignet, dans le salon, est à 45,7 degrés, non 48,6.
