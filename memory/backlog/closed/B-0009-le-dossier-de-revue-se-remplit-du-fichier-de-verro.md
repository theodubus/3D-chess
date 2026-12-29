<!-- socle: couche=backlog zone=publique -->
# B-0009 — Le dossier de revue se remplit du fichier de verrou npm, et le code du lot n'y paraît pas

> statut : fait · origine : commit:69d3ff5 · pour : socle · lu : backlog@0a02e1f7 · ref : ce commit

Premier lot d'un projet npm, relu par `python3 .socle/socle review` avant son push. Attendu :
un dossier qui montre le code à relire. Obtenu : un diff rangé par ordre alphabétique, dont
`package-lock.json` (5 151 lignes ajoutées) prend toute la place qui reste ; il finit ainsi :

```text
(diff tronqué : 186152 caractère(s) de plus non montrés ; `git diff origin/<branche>` les donne)
```

Tout ce qui suit le verrou dans l'ordre alphabétique, donc `package.json` et `src/`, manque,
et la commande donnée le rend précédé du même verrou. Coût : dire au relecteur, hors du
dossier, quels chemins lire en plus ; sans cela, il relirait un lot sans son code. Un diff
qui met en dernier, ou résume en une ligne, les fichiers de verrou l'éviterait.

Vu avec le socle 0.7.0.

## Satisfait quand

- [x] l'humain a envoyé l'issue
