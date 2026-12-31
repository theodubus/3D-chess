<!-- socle: couche=backlog zone=publique -->
# T-0049 — La pièce prise s'emporte d'un seul élan, sans bond au départ

> statut : fait · origine : J-2026-12-31-K · besoin : B-0004 · lu : backlog@8ce20f01 · ref : ce commit

Une pièce prise, serrée entre ses voisines, monte presque droit : `planCarry`, dans `src/scene/carry.ts`, lui donne alors une montée raide, faite parfois en 14 à 20 % du temps au lieu de la moitié. Elle bondit, s'arrête presque, puis repart. Théo l'a vu à 20… Nxe7 de la Toujours verte.

Le chemin reste le même ; la pièce le suit d'un seul élan, qui croît puis décroît. **L'aperçu est approuvé** (D-0025) ; il est dans le même correctif que T-0048.

| Prise | pointe avant | pointe après | en moyenne |
| --- | --- | --- | --- |
| 20… Nxe7, la Toujours verte | 108 cm/s | 68 | 44 |
| 15. Bxf4, l'Immortelle | 101 cm/s | 54 | 35 |
| 18… Bxe7, Deep Blue | 92 cm/s | 67 | 43 |
| 21. Nxg7+, l'Immortelle | 81 cm/s | 65 | 42 |

Seules les pièces qu'une main emporte hors de l'échiquier changent. Étendu à celles qui prennent, 4. Nxe4 de Deep Blue ne se poussait plus, contre un test ; sans joueur, une pièce prise doit bondir pour laisser passer l'autre.

## Fait quand

- [x] Théo a approuvé l'aperçu (D-0025)
- [x] sur les cinq parties, aucune pièce emportée ne va plus de 1,7 fois plus vite en pointe qu'en moyenne ; un test le tient, et il échoue sur le commit parent
- [x] elle ne touche rien, à ses vrais pas ; aucune valeur attendue changée
