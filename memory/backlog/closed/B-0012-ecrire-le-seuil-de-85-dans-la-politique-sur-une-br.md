<!-- socle: couche=backlog zone=publique -->
# B-0012 — Écrire le seuil de 85 % dans la politique, sur une branche à toi

> statut : fait · pour : humain · origine : J-2026-12-29-AC · lu : backlog@82b5ea33 · ref : J-2026-12-29-AD

Théo veut que les sessions programmées s'arrêtent à 85 % de la limite d'usage de la semaine, et non
plus à 75 % (D-0007@73ab9676). Ce seuil est dans `.socle/policy.toml`, que lui seul peut changer.

Sur https://github.com/theodubus/3D-chess/edit/main/.socle/policy.toml, vers la fin du fichier,
enlever le dièse et l'espace devant deux lignes, et changer le nombre :

```toml
[handoff]
week_ceiling = 85
```

Puis « Commit changes », en choisissant une nouvelle branche, et le dire dans la conversation.
L'agent vérifie que rien d'autre ne change, pose la demande que le socle exige pour ce fichier, puis
réunit la branche à la sienne.

## Satisfait quand

- [x] une branche de Théo porte `week_ceiling = 85` dans la politique, et il l'a dit
