<!-- socle: couche=backlog zone=publique -->
# B-0022 — Un correctif de passation ne se retire plus une fois que le journal cite un fichier qu'il contient

> statut : fait · origine : J-2026-12-30-I · pour : socle · lu : backlog@e4491bd0 · ref : ce commit

Une passation portait un correctif, `essais.patch`, dont les fichiers n'ont jamais été commités pour eux-mêmes. Le journal, qui raconte la
séance, cite l'un d'eux entre accents graves, « `saut.test.ts` rejoue le défaut », par son chemin entier. Le contrôle l'accepte tant que le
correctif est suivi par le dépôt.

Une fois le correctif servi et la branche fusionnée, on le retire, comme le demande le rangement d'un lot (« un dossier de passation, retiré à
son intégration »). `verify --fast` échoue alors :

```text
memoire.references   ECHEC
    | memory/journal/2026-12.md:313 — chemin cité inexistant : `<racine>/essai/saut.test.ts`
```

Le journal est en ajout seul : la citation ne se corrige pas, et le correctif, mille lignes ici, reste dans le dépôt pour toujours. Attendu :
dans une couche gelée, un chemin que portait un correctif suivi par un commit d'avant est accepté, comme l'est déjà un fichier supprimé depuis.

Vu avec le socle 0.7.0.

## Satisfait quand

- [x] l'humain a envoyé l'issue
