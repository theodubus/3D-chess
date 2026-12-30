<!-- socle: couche=backlog zone=publique -->
# T-0038 — La partie en direct se met en pause quand la page est cachée

> statut : fait · origine : J-2026-12-30-S · besoin : B-0026 · lu : backlog@3796c6fe · ref : J-2026-12-30-U

Le navigateur ne dessine plus une page cachée, et `src/ui/page.ts` ne le regarde pas : la partie ne reçoit plus de pas, mais sa pendule compte le temps vrai (`src/game/live.ts`, ADR-0015). `LiveGame` sait déjà se mettre
en pause et reprendre. À décider en ADR, réversible : au retour, la partie repart d'elle-même, sauf si Théo l'avait mise en pause avant ; c'est ce que l'agent lui a dit.

## Fait quand

- [x] un test cache la page pendant qu'un camp réfléchit, et de même pendant un geste : aucune pendule ne perd de temps, et la partie reprend au retour où elle en était
- [x] une partie déjà en pause avant de partir le reste au retour
- [x] la lecture d'une partie finie se comporte de même
