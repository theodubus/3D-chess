<!-- socle: couche=backlog zone=publique -->
# T-0012 — À une prise, la pièce qui prend n'attend plus que l'autre soit rangée : les deux mouvements s'enchaînent

> statut : fait · origine : J-2026-12-29-AJ · besoin : B-0002 · lu : backlog@af07fb54 · ref : ce commit

Théo : « ca fait un peu bizarre lors des prises la pièce prise qui se déplace d'abord, puis quelques
secondes après celle qui prend ». Aujourd'hui, un geste attend la fin du précédent
(ADR-0003@9411f757) : la pièce prise va jusqu'à sa place sur la table, environ une seconde, puis
l'autre part.

Choix de l'agent, à écrire en ADR : comme un vrai joueur, la pièce qui prend part la première ; la
pièce prise quitte sa case juste quand l'autre arrive, et va se poser à côté pendant que l'autre
s'installe. Rien ne se touche : le départ de la prise se calcule, comme la hauteur du trajet
(ADR-0006@cfb4d352). Au niveau 2, une seule main pourra faire les deux.

Piste pour ne changer aucune valeur attendue : garder l'ordre des gestes de `src/game/gestures.ts`, et
dire à la scène, au début d'un geste, celui qui le suit ; elle les mène ensemble. Le dernier geste
finit quand tout est posé, sinon la lecture coup par coup s'arrêterait avec une pièce en l'air. Si un
test du dépôt affirme malgré tout le contraire, une demande le nomme avant le code.

## Fait quand

- [x] un test montre qu'à chaque prise de la partie de test et des parties en exemple, la pièce qui prend part la première, et que la prise finit de sortir sans que l'autre s'arrête en chemin
- [x] un test montre que rien ne se touche pendant que les deux bougent, prise en passant et promotion avec prise comprises
- [x] un test montre qu'un coup joué seul, puis arrêté, laisse toutes les pièces posées
- [x] l'agent a regardé une planche de captures à pas fixe, avant et après
