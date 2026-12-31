<!-- socle: couche=backlog zone=publique -->
# T-0047 — La main a les proportions d'une vraie : doigts inégaux, pouce plus court, bosse à sa base

> statut : bloqué · origine : J-2026-12-31-A · besoin : B-0004 · lu : backlog@26898039

**Attend le choix de Théo** sur l'aperçu du 31 décembre (C-0002) : 1, ne rien changer ; 2, les doigts inégaux ; 3, avec le pouce plus court ; 4, avec la bosse en plus, ce que l'agent recommande.

Mesuré sur commit:4cd503a, de l'articulation à la paume jusqu'au bout, en part du majeur :

| | modèle | vraie main | aperçu |
| --- | --- | --- | --- |
| index | 99 % | 90 % | 91 % |
| annulaire | 95 % | 95 % | 92 % |
| auriculaire | 89 % | 77 % | 77 % |
| pouce, de son premier anneau | 82 % | 63 % | 69 % |
| premier os du pouce, dans la paume | 39 % | 50 % | 46 % |

Les vraies mains sont données de mémoire, la table n'ayant pas pu être lue : elles orientent, elles ne prouvent rien. Le pouce trop long et son articulation trop près du poignet sont donc un seul défaut : son os de la paume est trop court, ses phalanges trop longues.

L'aperçu, à refaire dans `scripts/models/player.ts` :

- chaque os garde ses dix premiers et ses dix derniers millimètres, et s'étire ou se raccourcit entre les deux, l'os suivant avec lui : index × 0,92, annulaire × 0,97, auriculaire × 0,86 ; pouce × 1,2 pour le premier os, × 0,84 pour les deux autres ;
- les bases des doigts font un arc, la paume avec elles : majeur 2 millimètres plus loin, annulaire 2 plus près, auriculaire 5 ;
- la bosse grossit la paume autour du premier os du pouce, jusqu'à 60 % vers son milieu ; elle y laisse deux petits plis, à lisser ;
- dans `src/scene/arm.ts`, le bout du pouce posé va en [-0,060, -0,0422, -0,130] ; les doigts posés gardent leur corde, à la mesure de leur longueur.

Rien n'a encore été essayé sur les gestes : des doigts plus courts changent toutes les prises, et toutes les parties sont à remesurer. Si une prise se casse, l'aperçu montre ce qui compte pour Théo, pas une valeur à tenir.

## Fait quand

- [ ] un test tient les proportions choisies par Théo, des deux mains ; il échoue sur le modèle d'avant
- [ ] la main posée touche toujours le bois, et les cinq parties entières passent, aucune valeur attendue changée
- [ ] la main posée ressemble à l'aperçu choisi, regardée des deux côtés, avec une main qui prend une pièce et une main sous le menton
