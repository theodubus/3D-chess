<!-- socle: couche=backlog zone=publique -->
# B-0021 — Le rappel du contexte trop lourd n'arrive qu'à la fin d'un tour : un tour long le franchit sans le savoir

> statut : fait · origine : J-2026-12-29-CA · pour : socle · lu : backlog@aacc2da4 · ref : ce commit

Le projet menait un lot en session cloud de Claude Code. L'agent a fini un premier lot de code au milieu d'un tour, à 617 000 jetons de
contexte, et a commencé la tâche suivante sans faire le calcul que demande `socle-batch`, « La consommation ». C'est l'oubli de l'agent.

Attendu : que le rappel du contexte trop lourd vienne au moment où changer de session paie, à la fin d'un lot.

Constaté : il ne vient que du hook de fin de tour. Le tour a duré 71 minutes et le rappel est arrivé après, à 720 771 jetons : « Le contexte de
cette session atteint 720 771 jetons, 83 479 à son premier appel : un tour de travail de 40 appels y relirait quelque 23,1 millions de
jetons de plus qu'une session neuve ». Trois commits avaient pourtant fait tourner les hooks du socle entre-temps, sans rien en dire.

Une piste : que le hook `PreToolUse` ou `pre-commit` fasse le même calcul à chaque commit, et le dise une fois, sans rien refuser.

Vu avec le socle 0.7.0.

## Satisfait quand

- [x] l'humain a envoyé l'issue
