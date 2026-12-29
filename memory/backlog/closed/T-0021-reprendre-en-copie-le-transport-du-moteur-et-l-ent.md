<!-- socle: couche=backlog zone=publique -->
# T-0021 — Reprendre en copie le transport du moteur, et l'entendre répondre à fils comme sur un seul

> statut : fait · origine : J-2026-12-29-BD · besoin : B-0003 · lu : backlog@4b073a78 · après : T-0020 · ref : J-2026-12-29-BI

À reprendre en copie de https://github.com/theodubus/chess, le commit d'origine noté en tête de chaque fichier
(F-0006@b551c1da) : `ui/src/engine/web/` (les deux transports et leurs tests), `Engine.ts`, `UciSession.ts`, ce qu'il
faut de `analysis.ts` et `options.ts`, et le choix de la voie dans `WebEngine.ts` ; puis `ui/pages/`, le service
worker qui isole la page, sans quoi la voie à fils n'existe pas sur GitHub Pages. La pendule du même dépôt,
`ui/src/GameClock.ts`, sert à T-0022.

Pièges : les modules ne se téléchargent qu'à la première partie en direct ; `src/ui/version.ts` compare la page à
celle en ligne, et le service worker passe entre les deux ; une page ouverte sans isolation doit garder le repli.
Trois autres sont dans le cadrage : `score cp` est du point de vue du camp au trait, `bestmove 0000` veut dire
aucun coup légal, une suite de coups qui en contient un illégal est refusée en entier.

## Fait quand

- [x] les tests repris passent ici, et chaque fichier copié nomme son dépôt et son commit d'origine
- [x] un script lancé en CI fait répondre le vrai module par la session copiée, à fils et sur un seul : poignée de main, un coup légal, une position refusée
- [x] la page construite est isolée dans Chromium, garde la voie à fils, et retombe sur le repli quand l'isolation manque
- [x] ouverte après https://theodubus.github.io/chess/ dans le même onglet, la page est isolée quand même (D-0015)
- [x] derrière le service worker, l'avis de version plus récente apparaît encore (D-0015)
