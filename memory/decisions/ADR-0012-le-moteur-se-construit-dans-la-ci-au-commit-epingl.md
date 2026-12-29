<!-- socle: couche=decisions zone=publique -->
# ADR-0012 — Le moteur se construit dans la CI au commit épinglé, et la page ne se publie qu'avec celui qui a été comparé au binaire

> statut : acceptée · date : 2026-12-29 · lu : decisions@cd668221

## Contexte

La page aura besoin de ShallowRed en WebAssembly (B-0003@fce29415). Le cadrage veut qu'il soit construit depuis son
dépôt à un commit épinglé, avec ses propres commandes, et publié seulement s'il répond comme son binaire
(F-0006@b551c1da). Ses trois modules pèsent 14 Mo chacun : versionnés, chaque nouveau commit du moteur
alourdirait l'historique d'autant, pour toujours.

## Décision

- `scripts/engine/pin.json` est le seul endroit qui nomme le commit : 9543aeb, la branche par défaut du moteur au
  29 décembre 2026, celui que l'essai a construit. Le cadrage citait 0f28867, d'octobre.
- `npm run engine` télécharge ce commit dans un dossier temporaire, construit le binaire et les trois modules par les
  commandes du moteur, les compare par `ui/dev/wasm-check.mjs`, puis seulement les dépose dans `public/engine/`,
  que git ignore, avec les licences du code qu'ils embarquent et `modules.json` : le commit, la taille
  et l'empreinte de chaque fichier. Vite recopie ce dossier tel quel dans la page construite.
- La CI du projet lance cette commande, et garde le résultat en cache tant que ni le commit ni ces scripts ne
  changent. Une exécution qui échoue n'écrit rien dans le cache.
- `npm run check:engine` relit la page construite avant toute publication : le commit épinglé, chaque fichier
  présent, chaque empreinte égale à celle d'après la comparaison.
- Sans modules, les tests, la page de développement et la construction marchent : la page ne propose alors
  que les parties à rejouer.

## Conséquences

La CI prend deux ou trois minutes de plus quand le commit épinglé change, quelques secondes sinon. Elle dépend alors
de GitHub, des paquets de Rust et de npm : une panne de l'un d'eux retarde une publication, sans rien
casser de la page en ligne. Changer de moteur, c'est changer un commit dans un fichier ; revenir en arrière aussi.
Pour versionner les modules à la place, il suffirait de ne plus ignorer le dossier.
