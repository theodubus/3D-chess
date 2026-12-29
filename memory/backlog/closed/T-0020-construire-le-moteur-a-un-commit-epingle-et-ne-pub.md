<!-- socle: couche=backlog zone=publique -->
# T-0020 — Construire le moteur à un commit épinglé, et ne publier que s'il répond comme le binaire

> statut : fait · origine : J-2026-12-29-BD · besoin : B-0003 · lu : backlog@4b073a78 · ref : J-2026-12-29-BG

Le cadrage le demande (F-0006@b551c1da) : le module se construit depuis https://github.com/theodubus/chess à
un commit épinglé, avec ses propres commandes (`ui/dev/build-wasm.mjs`), et ne se publie que si
`ui/dev/wasm-check.mjs` lui trouve les réponses du binaire natif. Rien du moteur n'est modifié ni recopié ici.

Essayé dans une session cloud, au commit 9543aeb de ce dépôt (J-2026-12-29-BD) : tout se construit en moins
d'une minute sur quatre cœurs, sans réseau autre que les paquets de Rust et de npm. Chaque module pèse 14 Mo,
7,2 compressé, le réseau de neurones compris. À décider par une ADR : construire dans la CI, avec un cache au
nom du commit (conseillé : rien de lourd n'entre dans l'historique), ou versionner les modules. Et quel commit
épingler : le cadrage cite 0f28867, d'octobre ; celui essayé est la branche par défaut du 29 décembre.

La page se développe et se teste sans Rust : `npm ci`, `npm test` et `npm run dev` marchent sans les modules, et la
page construite sans eux rejoue les PGN. `.github/workflows/project.yml` n'est pas un fichier protégé.

## Modèle de menace

`npm run check:engine` et l'écart refusé sur `vendor/` gardent de l'oubli et de l'erreur : un moteur absent, d'un autre commit,
abîmé en route, une copie retouchée. Ils n'arrêtent pas quelqu'un qui le voudrait : `modules.json` s'atteste
lui-même, et un module changé avec son empreinte passe.

## Fait quand

- [x] une commande du projet construit les modules au commit épinglé, écrit à un seul endroit, et les compare au binaire
- [x] la CI les construit, ou les prend de son cache, et refuse de publier une page dont un module diffère du binaire ou manque
- [x] les tests, la page de développement et la construction marchent sans les modules
- [x] le README dit d'où vient le moteur, sous quelle licence, et comment changer de commit
