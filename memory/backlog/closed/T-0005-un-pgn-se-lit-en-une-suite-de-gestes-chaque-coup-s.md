<!-- socle: couche=backlog zone=publique -->
# T-0005 — Un PGN se lit en une suite de gestes, chaque coup spécial décomposé

> statut : fait · origine : J-2026-12-29-N · besoin : B-0002 · après : B-0001 · lu : backlog@ee18347e · ref : ce commit

Un module sans navigateur ni scène : chess.js lit le PGN, et chaque demi-coup devient une
liste de gestes. Une prise retire la pièce prise ; un roque déplace le roi, puis la tour ;
une promotion retire le pion et amène la nouvelle pièce ; une prise en passant retire un
pion qui n'est pas sur la case d'arrivée. Le mode en direct (B-0003) se servira des mêmes
gestes : rien ici ne suppose une partie finie.

## Fait quand

- [x] un PGN de test, construit et vérifié par chess.js, contient les deux roques, une prise en passant, une promotion avec prise et un mat
- [x] un test applique les gestes de chaque demi-coup à une position de départ, et retrouve à chaque fois celle de chess.js
- [x] un PGN illisible ou au coup illégal rend une erreur qui dit où, un test le montre ; un PGN qui part d'une autre position (`FEN`) se lit aussi
