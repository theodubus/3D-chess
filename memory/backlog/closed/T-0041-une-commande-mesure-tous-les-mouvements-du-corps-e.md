<!-- socle: couche=backlog zone=publique -->
# T-0041 — Une commande mesure tous les mouvements du corps et nomme les pires coups

> statut : fait · origine : J-2026-12-30-X · besoin : B-0027 · lu : backlog@26898039 · ref : ce commit

Une commande `npm run`, à côté de `look:sheet`, joue les cinq parties comme la page et liste les pires demi-coups, pour chaque mesure : allers et retours de la tête, du dos et des deux mains, dans les trois directions ; vitesse de la tête,
des mains et des coudes ; coude plus haut que l'épaule sur un bras qui ne joue pas ; angle du poignet ; plis des doigts. Elle dit chaque pire coup par sa partie et son numéro, pour qu'une planche le montre aussitôt.

`test/seated-game.ts` suit déjà la tête, les coudes et les poignets pendant les parties entières : s'en servir plutôt que mesurer une deuxième fois. Les cinq parties, une par processus, prennent huit secondes.

## Fait quand

- [x] la commande tient en une minute, et un test vérifie chaque mesure sur un mouvement fabriqué dont on connaît la réponse
- [x] lancée sur 370e046, elle nomme 4. fxg7 pour la main, et retrouve les trois constats de J-2026-12-30-T
- [x] `.claude/skills/regarder-le-rendu/SKILL.md` et le README la disent, à lancer avant chaque lien
