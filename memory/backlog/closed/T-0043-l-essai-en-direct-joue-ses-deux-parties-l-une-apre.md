<!-- socle: couche=backlog zone=publique -->
# T-0043 — L'essai en direct joue ses deux parties l'une après l'autre, jusqu'à leur fin

> statut : fait · origine : J-2026-12-30-X · besoin : B-0028 · lu : backlog@26898039 · ref : ce commit

Dans `scripts/transport/game.ts`, les deux parties se jouent ensemble et se disputent le processeur, qui dessine aussi la scène. Le relecteur les a jouées l'une après l'autre (`game-seq.ts`, dans essais-de-la-revue-de-cap.patch, gardé dans l’historique de git) :
trois exécutions sur trois vont au bout, contre deux sur quatre. Une à deux minutes de plus par exécution, sur cinq environ aujourd'hui.

## Fait quand

- [x] les deux parties se jouent l'une après l'autre, et « Temps écoulé » fait échouer l'essai, avec le nombre de demi-coups joués
- [x] cinq exécutions de suite vont au bout ici, et celle de la CI aussi ; sinon, la cadence change jusque-là
