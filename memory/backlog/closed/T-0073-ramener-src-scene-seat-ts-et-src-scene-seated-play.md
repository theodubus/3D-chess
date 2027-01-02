<!-- socle: couche=backlog zone=publique -->
# T-0073 — Ramener src/scene/seat.ts et src/scene/seated-play.ts sous leur plafond de mutation

> statut : fait · origine : J-2027-01-02-C · besoin : B-0030 · lu : backlog@ea7b15ad · ref : J-2027-01-02-P

Le balayage entier de `main` (exécution 53202329919, sur commit:bf31960) compte 151 lignes abîmées que rien ne remarque dans `src/scene/seat.ts`, pour un plafond de 134, et 57 dans `src/scene/seated-play.ts`, pour 54. Chercher d'abord pourquoi : des lignes que seul un essai large voyait, un tirage d'un balayage à l'autre, ou un essai qui manque. Écrire les essais qui manquent ; un plafond ne se relève pas. Resserrer au passage celui de `src/scene/clock.ts`, de 9 à 6, mesuré là. Tant que ce n'est pas fait, le balayage du mardi est rouge.

## Fait quand

- [x] la cause de l'écart entre les deux balayages est écrite, avec sa mesure
- [x] un balayage de ces deux modules tient sous 134 et 54, leurs plafonds inchangés
- [x] le plafond de `src/scene/clock.ts` est celui que mesure ce balayage
