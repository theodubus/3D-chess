<!-- socle: couche=backlog zone=publique -->
# T-0045 — L'essai en direct ne perd plus au temps au premier coup sur une machine lente

> statut : fait · origine : J-2026-12-30-AI · besoin : B-0004 · lu : backlog@26898039 · ref : ce commit

Il bloque la pull request 26 : `npm run check:game` y perd au temps après un seul demi-coup, sur commit:fa82e29. Suite de T-0043, qui dit de changer la cadence tant que l'essai ne va pas au bout.

Du clic au premier coup, à 5 s + 1,5 s sauf à la dernière ligne :

| Machine | avant le lot (commit:f5dd9cb) | avec lui (commit:fa82e29) |
| --- | --- | --- |
| quatre cœurs, trois parties | 1,0 à 1,5 s | 1,1 à 1,5 s |
| un seul cœur, deux parties | 2,3 et 3,1 s | 1,8 et 3,1 s |
| un cœur partagé avec deux autres programmes, deux parties | perdue au temps, puis 3,6 s | 5,6 et 4,8 s |
| le même, à 15 s + 1,5 s, deux parties | 8,3 et 7,5 s | 6,4 et 6,6 s |

Le lot n'y est pour rien : l'échec se reproduit sans lui. Sur ce cœur partagé, à l'ancienne cadence, les coups suivants prennent une à deux secondes et demie.

## Fait quand

- [x] l'échec est reproduit ici, sur la version d'avant le lot, et ne revient pas à la nouvelle cadence dans les mêmes conditions
- [x] l'essai joue ses deux parties jusqu'à leur vraie fin, ici : 288 demi-coups en 470 secondes par le moteur à fils, 123 en 213 par le repli, deux nulles par répétition
