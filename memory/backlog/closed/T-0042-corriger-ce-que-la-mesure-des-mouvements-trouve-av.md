<!-- socle: couche=backlog zone=publique -->
# T-0042 — Corriger ce que la mesure des mouvements trouve, avant le prochain lien

> statut : fait · origine : J-2026-12-30-X · besoin : B-0027 · lu : backlog@26898039 · après : T-0039, T-0040, T-0041 · ref : ce commit

La mesure du relecteur (J-2026-12-30-T) trouve déjà, sur 3d646e5 : un bras qui ne joue pas, le coude plus haut que l'épaule pendant plus de 0,2 seconde, à 16 demi-coups sur 182, 1,45 seconde à 18… Bxg1 de l'Immortelle ; la tête qui monte et
descend de 22 à 40 millimètres à 16. Qb8+, 17. Rd8# et 18… Bxg1 ; la tête à plus d'un mètre par seconde à 5. gxh8=Q, 16. Qb8+ et 17. Rd8#. S'y ajoute ce que la commande de T-0041 trouvera d'autre.

Chaque constat se regarde d'abord en planche : un chiffre sorti du lot n'est pas toujours un défaut qui se voit.

## Fait quand

- [x] chaque constat est corrigé, avec un test qui échoue sur le code d'avant, ou écarté au journal avec ce que la planche montre
- [x] la commande de T-0041, relancée après T-0039 et T-0040, ne nomme plus rien qui n'ait sa raison au journal
