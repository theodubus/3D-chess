<!-- socle: couche=backlog zone=publique -->
# T-0007 — La partie se regarde dans la page : lecture, pause, pas à pas, vitesse, PGN collé ou ouvert

> statut : ouvert · origine : J-2026-12-29-N · besoin : B-0002 · après : T-0006 · lu : backlog@ee18347e

Les commandes, utilisables au doigt comme à la souris, et le PGN collé ou ouvert depuis un
fichier. Revenir en arrière compte dans le pas à pas. chess.js refuse un fichier de plusieurs
parties : choisir de le dire, ou de lire la première. Il refuse aussi deux commentaires de suite,
`{ a } { b }`, qu'un export annoté peut contenir : essayer de vrais exports.

## Fait quand

- [ ] un test montre que lecture, pause, pas avant, pas arrière et vitesse mènent la scène à la position attendue de chess.js
- [ ] un PGN refusé laisse la partie en cours, et la page dit pourquoi
- [ ] essayé par Playwright dans la page construite, sur ordinateur et téléphone : un PGN collé, puis un fichier ouvert, se rejouent jusqu'au bout
