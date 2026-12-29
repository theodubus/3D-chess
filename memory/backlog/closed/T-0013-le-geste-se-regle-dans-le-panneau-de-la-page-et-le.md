<!-- socle: couche=backlog zone=publique -->
# T-0013 — Le geste se règle dans le panneau de la page, et les tests ont leurs propres réglages

> statut : fait · origine : J-2026-12-29-AJ · besoin : B-0002 · lu : backlog@af07fb54 · ref : ce commit

Première suggestion de la revue de cap, retenue par Théo (D-0010@c04c869b). Le panneau ne règle que la
vue, les lumières et une vitesse globale (ADR-0005@f9410f5d) ; la hauteur et le rythme du geste sont des
constantes de `src/scene/carry.ts`. Théo doit pouvoir les régler lui-même et renvoyer les valeurs.
Et ses valeurs ne doivent pas casser les tests : mis dans `src/scene/settings.json`, une vitesse de
0,7 ou 1,5 en casse un, un demi-tour par minute 23 (J-2026-12-29-AF@553fe1db).

Les tests de la page reçoivent leurs propres réglages, sans changer une valeur attendue. Ceux qui
gardent l'échiquier entier dans la vue de près restent branchés sur le vrai fichier : c'est leur rôle.

## Fait quand

- [x] un test montre que la hauteur au ras de l'échiquier, le temps de saisie et la vitesse du trajet se règlent dans le panneau, et changent le geste suivant
- [x] un test montre que ces valeurs, copiées puis remises dans le fichier de configuration, redonnent le même geste
- [x] tous les tests passent avec une vitesse de 1,5 et un demi-tour par minute dans `src/scene/settings.json`, essai noté au journal
- [x] un test montre qu'aucune valeur permise par le panneau ne fait se toucher deux pièces
