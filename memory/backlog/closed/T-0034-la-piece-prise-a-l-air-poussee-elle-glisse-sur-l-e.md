<!-- socle: couche=backlog zone=publique -->
# T-0034 — La pièce prise a l'air poussée : elle glisse sur l'échiquier, loin de celle qui arrive, sans sauter

> statut : fait · origine : J-2026-12-30-M · besoin : B-0004 · lu : backlog@73991074 · ref : J-2026-12-30-P

Théo : « certaines prises ne donnent pas l'impression d'une pièce poussée, parfois celle prise "saute" carrément de quelques mm et va dans une direction étrange, ex 4. Fxg7 »,
le quatrième coup blanc, fxg7, de la partie des coups spéciaux.

Où regarder : `escapesFor` et `seekSidestep`, dans `src/scene/pieces.ts` (ADR-0020). La pièce prise s'y écarte toujours un peu au-dessus de l'échiquier, plus haut encore
s'il y a une voisine, et dans celle de seize directions où ni l'autre pièce ni les doigts ne la touchent : rien ne lui demande de partir du côté où on la pousse. La
faire glisser au ras, dans le sens du coup ou des doigts, chaque fois que la place le permet ; quand elle ne le permet pas, autour d'une pièce serrée, dire ce qui se
passe à la place : la prendre d'abord, par exemple, comme on le fait à la main.

## Fait quand

- [x] un test dit que la pièce prise ne quitte pas l'échiquier tant qu'on la pousse, et de quel côté elle part, sur toutes les prises des cinq parties en exemple ; les exceptions sont comptées et justifiées
- [x] 4. fxg7 de la partie des coups spéciaux est regardé en planche, de près, avant et après
- [x] les parties entières passent toujours : rien ne se traverse
