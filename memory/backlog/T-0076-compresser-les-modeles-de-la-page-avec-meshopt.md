<!-- socle: couche=backlog zone=publique -->
# T-0076 — Compresser les modèles de la page avec meshopt

> statut : ouvert · origine : J-2027-01-02-L · besoin : B-0053 · lu : backlog@91526fe2

Estimé avec meshoptimizer, sans rien perdre des nombres du fichier : `src/scene/assets/salon.bin` passe de 2,93 à 1,87 Mo, et `src/scene/assets/player.glb` de 388 à 105 Ko (184 aujourd'hui une fois compressé par GitHub). three.js lit ce format (`EXT_meshopt_compression`) avec son propre décodeur, 29 Ko avant compression, à donner au chargeur dans `src/main.ts`. Le fichier se fabrique dans `scripts/salon/pack.ts` et `scripts/models/player.ts`.

Le décodeur est du WebAssembly : vérifier la page sur Pixel 7 et ordinateur, et l'aperçu sous une politique stricte. Ses mentions de licence vont avec les autres.

## Fait quand

- [ ] un essai relit les deux fichiers compressés, et y retrouve les mêmes points et les mêmes triangles qu'avant
- [ ] la page en ligne télécharge 2,3 Mo au plus, et la même vue, avant et après, ne se distingue pas
