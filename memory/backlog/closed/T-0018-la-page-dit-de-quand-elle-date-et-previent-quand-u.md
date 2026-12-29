<!-- socle: couche=backlog zone=publique -->
# T-0018 — La page dit de quand elle date, et prévient quand une version plus récente est en ligne

> statut : fait · origine : J-2026-12-29-AS · besoin : B-0002 · lu : backlog@4e7424a2 · ref : ce commit

Théo a jugé deux fois l'ancienne page en croyant voir la nouvelle : avant la fusion, puis après, son
navigateur la gardant. GitHub Pages la fait garder dix minutes, et ne laisse pas régler cette durée.
Tant que Théo juge à l'œil (F-0009), il doit savoir ce qu'il regarde.

Piste : la date de construction, près de « Code source » dans le panneau ; et, à l'ouverture, une
lecture de la page sans cache, qui propose de recharger si elle a changé.

## Fait quand

- [x] un test montre que le panneau dit la date de la version ouverte
- [x] un test montre qu'une page ouverte dans une version dépassée propose la nouvelle, et n'affiche rien si la lecture échoue ou si elle est à jour
