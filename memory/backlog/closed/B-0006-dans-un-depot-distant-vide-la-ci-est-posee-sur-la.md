<!-- socle: couche=backlog zone=publique -->
# B-0006 — Dans un dépôt distant vide, la CI est posée sur la branche de travail

> statut : fait · origine : J-2026-12-29-C · pour : socle · lu : backlog@e3b0c442 · ref : ce commit

Installation dans une session cloud, sur une branche de travail `claude/…`, d'un projet
dont le dépôt GitHub vient d'être créé : aucun commit, `git ls-remote --symref origin
HEAD` ne rend rien, et GitHub annonce `main` pour branche par défaut. Attendu : la CI
jugée au push sur `main`, ou un avertissement. Obtenu, dans la sortie de `socle install` :

```text
- CI du socle lancée par toute pull request, et au push sur `claude/…`, la branche par défaut
```

L'installeur prend la branche courante d'un dépôt sans commit pour la première qui sera
poussée. Le prompt d'installation demande pourtant d'ouvrir une pull request, impossible
sans une branche par défaut distincte. L'agent ne peut pas la créer lui-même : le hook lui
refuse un push sur `main`, et le contrôle avant commit refuse un premier commit vide.
Coût : arrêter l'installation, demander à l'humain de créer `main` sur GitHub, repartir
d'elle, puis relancer l'installeur pour corriger le workflow, qui est protégé. Le prompt
ou l'installeur pourrait demander `main` avant de poser quoi que ce soit.

Vu avec le socle 0.7.0.

## Satisfait quand

- [x] l'humain a envoyé l'issue
