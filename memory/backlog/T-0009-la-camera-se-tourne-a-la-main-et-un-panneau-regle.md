<!-- socle: couche=backlog zone=publique -->
# T-0009 — La caméra se tourne à la main, et un panneau règle la vue, les lumières et la vitesse

> statut : ouvert · origine : J-2026-12-29-N · besoin : B-0002 · après : T-0004 · lu : backlog@ee18347e

La caméra tourne autour de la table, au doigt ou à la souris, ou d'un lent mouvement seule.
Un panneau de réglages (lil-gui, MIT) porte la caméra, les lumières et la vitesse des
gestes : Théo règle et renvoie les valeurs, qui entrent dans un fichier de configuration
versionné. Il range aussi un lien vers le code source et vers `licences.txt`.

## Fait quand

- [ ] un test montre que la caméra ne passe ni sous la table ni à travers elle, et que la vue de départ garde entier ce que D-0005 choisit : l'échiquier, ou la table
- [ ] un test montre que les valeurs copiées depuis le panneau, remises dans le fichier de configuration, redonnent la même vue
- [ ] essayé par Playwright, au doigt et à la souris
