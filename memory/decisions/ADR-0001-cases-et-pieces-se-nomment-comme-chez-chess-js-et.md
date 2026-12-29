<!-- socle: couche=decisions zone=publique -->
# ADR-0001 — Cases et pièces se nomment comme chez chess.js, et un coup est une liste de trois gestes : retirer, déplacer, poser

> statut : acceptée · date : 2026-12-29 · lu : decisions@e3b0c442

## Contexte

La lecture d'un PGN (T-0005@7e7a4ecd) et la scène (T-0004@e1909211) avancent séparément, puis l'animation
(T-0006@65cd4348) et le mode en direct (B-0003@fce29415) les réunissent. Il leur faut les mêmes mots pour une
case, une pièce et un coup, et de quoi comparer la scène à chess.js après chaque demi-coup
(F-0007@e4c47706).

## Décision

- Une case est celle de chess.js (`a1` à `h8`), une pièce sa couleur (`w`, `b`) et son type
  (`p`, `n`, `b`, `r`, `q`, `k`), par ses types TypeScript : aucune table de conversion.
- Une position est une table des cases occupées. Une pièce se désigne par la case où elle est,
  jamais par un numéro à elle.
- Un coup est une liste ordonnée de gestes de trois sortes : retirer la pièce d'une case, la
  déplacer d'une case à une autre, en poser une neuve. Une prise retire d'abord, puis déplace ;
  un roque déplace le roi, puis la tour ; une promotion avance le pion, le retire, pose la
  nouvelle pièce.
- Un geste impossible (case vide, case d'arrivée occupée) lève une erreur : une divergence se
  voit au geste fautif, pas à la fin de la partie.
- `src/game/` ne connaît ni la scène ni le navigateur ; la scène en prend les types.

## Conséquences

Le lecteur de PGN et le moteur en direct donnent à la scène la même chose, et elle ne sait
pas lequel joue. Le bras du niveau 2 reçoit des gestes déjà dans l'ordre où une main les
ferait. Changer de bibliothèque de règles demanderait de garder ces noms, ou de les traduire à
l'entrée de `src/game/`.
