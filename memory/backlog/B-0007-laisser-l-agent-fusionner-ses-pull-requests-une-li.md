<!-- socle: couche=backlog zone=publique -->
# B-0007 — Laisser l'agent fusionner ses pull requests : une ligne de la politique à décommenter

> statut : ouvert · pour : humain · origine : D-0003 · lu : backlog@644e3664

Théo l'a permis (D-0003), mais la politique d'autonomie refuse encore la fusion à l'agent,
et lui seul peut l'écrire. Sans ce geste, il fusionne lui-même chaque pull request.

Depuis GitHub :

1. ouvrir https://github.com/theodubus/3D-chess/edit/main/.socle/policy.toml ;
2. dans la section `[irreversible]`, retirer le dièse et l'espace au début de la ligne
   `# tools = [...]`, et ne rien changer d'autre ;
3. commiter sur une nouvelle branche, `politique-fusion`, sans ouvrir de pull request ;
4. dire à l'agent que c'est fait : il pose la demande qui montre ce changement, et le
   réunit à sa branche une fois qu'elle est validée.

## Satisfait quand

- [ ] la politique de la branche par défaut porte la ligne sans son dièse
