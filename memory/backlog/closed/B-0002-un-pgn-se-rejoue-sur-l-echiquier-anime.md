<!-- socle: couche=backlog zone=publique -->
# B-0002 — Un PGN se rejoue sur l'échiquier animé

> statut : fait · origine : J-2026-12-29-B · lu : backlog@e3b0c442 · après : B-0001, B-0011 · ref : ce commit

La table, le plateau, les pièces et leurs ombres ; un PGN collé ou ouvert se lit avec
lecture, pause, pas à pas et vitesse. Les pièces sont générées en code, le cavalier compris
(ADR-0002@8bf5de72).

## Satisfait quand

- [x] un PGN de test, construit et vérifié par chess.js, se rejoue de bout en bout : les deux roques, une prise en passant, une promotion avec prise, un mat
- [x] à chaque demi-coup, la scène a les pièces de chess.js, un test automatique le montre
- [x] quelques parties en exemple se choisissent dans la page
- [x] Théo a validé le lien
