<!-- socle: couche=backlog zone=publique -->
# T-0036 — La main au repos pose le bas de sa paume sur la table

> statut : fait · origine : J-2026-12-30-S · besoin : B-0004 · lu : backlog@3796c6fe · ref : J-2026-12-30-U

Théo : « au repos, c'est bizarre seuls les doigts touchent la table et non le reste de la main qui flotte […] C'est normal que toute la main ne touche pas avec le creux de la main mais y'a même pas un bout de
paume qui touche ici ».

La forme de la main posée est `LAID`, dans `src/scene/seat.ts`, avec `PINCH.flat` et les doigts `laid` de `src/scene/arm.ts` : le poignet y reste quatre centimètres au-dessus des doigts. Les autres places où une
main se pose la partagent : `REST`, `SUPPORT`, `SIDE_REST` et `RETREAT`. Des tests fixent ces postures : aucune valeur attendue ne change sans demande.

## Fait quand

- [x] un test mesure la peau : au repos, le bas de la paume et le bout des doigts touchent la table, à deux millimètres près, le creux de la main non, et rien n'y entre
- [x] de même à chaque place où une main se pose, des deux côtés ; celle qui se retire devant l'autre joueur, le pouce au-delà du bord (ADR-0026)
- [x] les parties entières passent toujours, et la main au repos est regardée de près, de côté, avant et après
