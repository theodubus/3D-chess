<!-- socle: couche=decisions zone=publique -->
# ADR-0034 — Le corps aide la main dont le poignet se casserait, et la recherche s'en trouve plus courte

> statut : acceptée · date : 2026-12-31 · lu : decisions@0507fc80

## Contexte

T-0048@ee0162ee et T-0049@95cea228 : avec la main d'ADR-0033@2d3ccba6, le poignet se cassait à 59 degrés à 9… fxe6 et à 51 à 21. Nxg7+, et une pièce prise partait d'un bond. Théo a approuvé un aperçu où le dos, le buste et la main basculée redressent le poignet, et où la pièce s'emporte d'un seul élan, sauf l'ancien geste à 20… Nxe7 (D-0025@d26e5876). L'aperçu cherchait trop longtemps : jusqu'à seize secondes d'attente à 9… fxe6, processeur ralenti quatre fois.

## Décision

- **Deux recherches, l'une après l'autre** (`src/scene/hold.ts`). La prise ordinaire d'abord, choisie comme avant, avec moins d'essais. Si elle casse le poignet à plus de 42 degrés, ou si la main frôle ses voisines de plus de vingt millimètres en tout, une seconde essaie que le corps l'aide : le dos penché de douze degrés de plus ou le buste tourné, jamais les deux, la main basculée, et des coudes plus fins.
- **Trois limites gardent les gestes que Théo aime.** Pour saisir une pièce, le coude ne monte jamais plus haut que d'ordinaire ; pour la poser, il le peut. Le corps doit redresser un poignet cassé d'au moins huit degrés, sinon la prise ordinaire reste.
- **Rien ne s'essaie pour rien.** Une prise essayée à un endroit s'y retient ; une main dont les doigts butent déjà ne s'essaie plus avec un autre coude ; l'endroit qui vient d'arrêter une prise se regarde en premier ; l'angle d'un poignet se calcule sans poser le corps ; et la peau d'un os qui survole tout ne se mesure pas. À 1 200 essais, une recherche finit la tenue en cours et s'arrête.
- **La pièce emportée garde son chemin et sa durée, et le suit d'un seul élan** (`evened`, dans `src/scene/carry.ts`) : sa pointe ne passe pas 1,56 fois sa moyenne. Toutes les pièces emportées y passent, même celles qui montaient en douceur : à 11… cxb5 de l'Immortelle, l'une d'elles allait encore à 1,74.

Les deux vont ensemble : le nouvel élan sans l'aide du corps fait entrer un doigt de 3,5 millimètres dans une pièce à 15. Bxf4 de l'Immortelle, quand le test en tolère trois.

Écarté : des combinaisons plus nombreuses, le dos penché et le buste tourné à la fois, ou la main tournée davantage. Aucun des 236 gestes des cinq parties n'en voulait.

## Conséquences

Les 236 prises sont exactement celles de l'aperçu. Le pire poignet est à 48 degrés, à 20… Nxe7, et tous les autres à 41 ou moins ; huit pièces s'aident du corps. L'attente par demi-coup, processeur ralenti quatre fois, passe de 0,35 à 0,27 seconde en moyenne ; les coups que le corps aide, eux, attendent un peu plus qu'avant, au pire 1,9 seconde à 10… Qxg2# des Coups spéciaux. B-0024@3eace678 reste ouvert : au commit:67ada21, avant que la main cherche le poignet le plus droit, la moyenne était de 0,18.

Un geste tient toujours à peu : un nombre d'essais ou une prise de plus en change. Toute retouche se remesure sur les parties entières. Pour revenir en arrière : `git revert` du commit.
