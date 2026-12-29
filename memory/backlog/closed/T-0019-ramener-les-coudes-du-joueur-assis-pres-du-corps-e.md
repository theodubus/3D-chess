<!-- socle: couche=backlog zone=publique -->
# T-0019 — Ramener les coudes du joueur assis près du corps et de la table, au repos comme pendant un coup

> statut : fait · origine : J-2026-12-29-BB · besoin : B-0018 · lu : backlog@48eab514 · ref : J-2026-12-29-BC

Sur la branche `proto/personnage-assis` (commit:a849e9d), dans le fichier rigged-player.ts, avec le corps
de Quaternius. Pistes : au repos, poser les avant-bras plus loin sur la table, de part et d'autre de
l'échiquier, plutôt que les mains près du bord ; viser les coudes vers le bas et le côté, non vers
l'arrière. Garder ce qui marche : la main sur la pièce à chaque pas, aucun os étiré, le coude qui ne se
retourne pas d'un coup, les mains qui ne se gênent pas pendant un grand roque.

La page que Théo a déjà ouverte se met à jour à la même adresse : `inline.mjs` en fait le fichier, et
B-0017 donne le lien. C'est une page à lui, privée.

## Fait quand

- [x] un test de cette branche borne de combien chaque coude passe derrière le dos, au repos et à chaque pas des coups blancs de l'Opéra, et le coude n'y saute jamais d'un pas à l'autre
- [x] l'agent a regardé des planches du repos, d'un coup simple, d'une prise et d'un coup au fond, de face et de profil
- [x] la page privée du modèle de Quaternius montre la correction, et son lien est redonné à Théo
