<!-- socle: couche=decisions zone=publique -->
# ADR-0013 — Le transport du moteur est une copie que la CI refait, et la page s'isole sous une clé à elle

> statut : acceptée · date : 2026-12-29 · lu : decisions@bfa3044d

## Contexte

La page doit parler à ShallowRed par le code de son dépôt, repris en copie (F-0006@b551c1da), et ses fils exigent une
page isolée, que GitHub Pages ne sait servir qu'à travers un service worker. Deux pièges. Une copie qu'on retouche
n'est plus celle du moteur, et rien ne le dirait. Et https://theodubus.github.io/chess/ a la même origine que
cette page : les deux notent leur recharge sous le même nom dans l'onglet, et celle qui s'ouvre après l'autre
ne se recharge pas, donc n'est pas isolée.

## Décision

- Les fichiers repris sont dans `vendor/shallowred/`, dans leur arborescence, avec leurs tests. Trois lignes en tête
  disent l'adresse d'origine et retirent la vérification des types, plus stricte ici ; le reste est identique. Ils
  sont hors de `src/`, donc hors du lint et de la mutation.
- `npm run engine` les refait depuis le commit qu'il construit : `scripts/engine/pin.json` reste le seul
  endroit qui le nomme (ADR-0012@faf61931). La CI le relance dès qu'une copie change, et refuse un écart.
- `src/engine/connect.ts` est à nous, sous nos règles : c'est `WebEngine.ts` du moteur, réduit au choix de la voie. À fils
  si la page est isolée et que le navigateur connaît le SIMD ; sinon, ou si cette voie échoue, un seul fil, jusqu'à
  la fin de la page. Un module se télécharge à la première connexion, en demandant au serveur s'il a changé.
- `scripts/isolation.ts` ajoute à la page construite le service worker du moteur et son enregistrement, avec un nom
  de recharge propre à 3D-chess ; il échoue si le nom d'origine a disparu du script. En développement, le
  serveur pose les deux en-têtes.
- La pendule, `GameClock.ts`, est reprise sans son test : il passe par le meneur de partie du moteur,
  trois fichiers de plus qui ne serviraient à rien ici. T-0022@2f1b7418 l'éprouvera par l'usage qu'elle en fait.
- Deux essais avec le vrai moteur, en CI : `npm run check:transport` dans Node, `npm run check:browser` dans la
  page construite, servie comme par GitHub Pages. `playwright-core` ne télécharge aucun navigateur : c'est
  le Chrome de la machine.

## Conséquences

La page se recharge une fois à la toute première visite. Changer de moteur, c'est toujours changer un commit et relancer
`npm run engine`, puis enregistrer les copies refaites. Rien d'une autre origine ne se charge plus dans la page
sans un en-tête CORP. Pour revenir en arrière, retirer l'isolation de la page ne suffit pas : un navigateur garde
le service worker déjà installé, que `coi-sw.js` devrait alors remplacer par un autre qui se désinscrit.
