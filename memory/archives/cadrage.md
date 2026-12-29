# UI 3D spectacle — cadrage

29 oct. 2026 · @Théo

Décidé le 29 oct. 2026 : une application web en three.js, dans un dépôt séparé, où deux personnages stylisés jouent physiquement une partie, rejouée depuis un PGN ou jouée en direct par ShallowRed, sans toucher au moteur. Restent, avant de démarrer, les points de la dernière section.

## Le besoin

Un mode spectacle : deux personnages assis à une table jouent une partie en déplaçant les pièces à la main.

- **Ce qu'elle fait** : montrer une partie, rejouée depuis un PGN ou jouée en direct par deux moteurs UCI.
- **Ce qu'elle ne fait pas** : jouer plus fort, remplacer `ui/`, tourner sur GitHub Pages, viser le photoréalisme.
- **Contraintes** : le moteur ne change pas, il ne voit que l'UCI comme avec n'importe quelle interface ; personnages stylisés (décidé le 29 oct. 2026) ; licence AGPL, comme le reste du projet (D2).

## Décisions

Toutes prises le 29 oct. 2026 ; la troisième colonne garde ce qui les justifie.

| Décision | Choix | Pourquoi | Statut |
| --- | --- | --- | --- |
| **D1 — Où, avec quoi** | three.js, application web dans un dépôt séparé | Sans animateur, tout se fait en code, que je vérifie en rendant des images ; tu revois par un lien ; les règles et le moteur WebAssembly se reprennent de `ui/`. Godot ne vaudrait le coup qu'au niveau 3, avec toi dans son éditeur | Validé |
| **D2 — Licence** | AGPL, comme le reste | MIT ne débloquerait Unreal que sur le papier | Validé |
| **D3 — Ce qu'on regarde** | Rejouer un PGN, puis moteur contre moteur en direct ; humain contre moteur gardé en tête, non prioritaire | Le PGN n'a aucun moteur à piloter ; le jeu humain existe déjà dans `ui/` | Validé |
| **D4 — Pendule pendant un geste** | Au choix avant la partie : arrêtée ou qui tourne | Arrêtée, la partie se joue comme sans 3D ; qui tourne, c'est plus réaliste | Validé |
| **D5 — Niveau visé** | Le 2 ; le 3 décidé après l'avoir vu | Chaque niveau reprend le précédent | Validé |
| **D6 — Où ça tourne** | Navigateur | Rien à installer, ordinateur et téléphone ; le moteur en WebAssembly | Validé |
| **D7 — Moteurs en direct** | ShallowRed contre lui-même d'abord, d'autres plus tard | Un seul moteur à embarquer, déjà compilé pour la version Pages | Validé |
| **D8 — Cadence en direct** | Pendule réglable avant la partie, affichée dans la scène | Se combine au choix de D4 | Validé |
| **D9 — PGN à rejouer** | N'importe quel PGN, quelques parties fournies en exemple | Le plus ouvert, pour le même travail | Validé |
| **D10 — Modèles** | Autoriser quaternius.com dans le réseau de l'environnement | Je télécharge les packs et vérifie leurs licences moi-même | Validé |

## Le rendu par niveau

Chaque niveau reprend le précédent : on peut s'arrêter à n'importe lequel sans rien jeter. Les durées sont des ordres de grandeur, confiance faible.

| Niveau | Ce qu'on voit | Ce qui reste imparfait | Ordre de grandeur |
| --- | --- | --- | --- |
| **1 — Échiquier animé** | Table, plateau et pièces en 3D, avec ombres ; la pièce se soulève, suit un arc et se pose ; caméra libre ou en lent mouvement | Personne dans la scène | Quelques jours, la logique de partie reprise de l'interface actuelle |
| **2 — Deux joueurs assis** | Deux personnages qui respirent, regardent le plateau, réfléchissent ; le bras va chercher la pièce, qui suit la main | Geste mécanique, doigts qui ne saisissent pas, bras étiré vers les cases éloignées, pièce prise qui disparaît | 2 à 6 semaines de plus |
| **3 — Scène de film** | Le joueur se penche, saisit entre pouce et index, contourne les autres pièces ; prise posée à côté du plateau, roque roi puis tour, promotion avec une dame de la réserve ; réactions selon l'évaluation du moteur ; caméra de mise en scène | Sans plafond net : c'est du polissage, jugé à l'œil | Plusieurs mois |

Godot, écarté le 29 oct. 2026, aurait coûté une à trois semaines au niveau 1 : la logique de partie et le pilote UCI y auraient été à réécrire.

## Architecture

*Diagram: Le moteur ne voit que l’UCI ; le spectacle vit dans une page web (architecture · deux programmes, une frontière UCI)*

Deux programmes séparés : le dépôt du moteur ne change pas\
ShallowRed · WebAssembly, inchangé\
Autre moteur UCI · via un pont local\
UCI\
en texte\
Application web three.js, dépôt séparé\
Pilote UCI · repris de ui/\
Lecteur PGN · rejoue une partie finie\
Partie · règles, pendules, fin de partie\
File de gestes · décompose chaque coup\
Scène 3D · personnages, bras, caméra\
go, puis bestmove\
coups du PGN\
coup à jouer\
geste fini

La pendule s'arrête pendant chaque geste et reprend quand la scène signale « geste fini ». En mode PGN, aucun moteur ne tourne : le lecteur remplace le pilote.

## Briques existantes

Tout existe : la scène et l'animation viennent de three.js et de Quaternius, les règles et le moteur de `ui/`.

| Brique | Rôle | Licence |
| --- | --- | --- |
| three.js | Rendu 3D dans le navigateur, lecture et enchaînement des animations | MIT |
| [CCDIKSolver](https://threejs.org/docs/pages/CCDIKSolver.html), ou une IK à deux os calculée directement | Amener la main sur la pièce | MIT |
| [Quaternius Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) | Personnages stylisés | CC0, à revérifier par pack |
| [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | Animations sur un squelette humanoïde commun | CC0, à revérifier par pack |
| `ui/` de ce dépôt | Règles avec chess.js, transport UCI, ShallowRed en WebAssembly | AGPL ; chess.js sous BSD |
| Chromium et Playwright | Mes captures, pour vérifier chaque rendu | Outils, non distribués |

## Risques et inconnues

Le plus gros risque est le jugement visuel, pas la technique.

- **Le naturel se juge à l'œil.** Je vérifie chaque rendu par des captures : Chromium sans écran rend le WebGL dans ma session, en logiciel (vérifié le 29 oct. 2026). Mais un mouvement se juge en vidéo : aux niveaux 2 et 3, chaque étape attend ton retour sur un lien.
- **Le réseau de la session.** quaternius.com et threejs.org sont refusés par le réseau de la session actuelle : à autoriser dans les réglages de l'environnement, ou tu télécharges les packs toi-même.
- **L'IK de three.js.** Son solveur a des retours de tremblements sur des modèles glTF ; repli : un bras est une chaîne de deux os, dont la pose se calcule directement.
- **Les coups spéciaux.** Prise, roque, promotion et prise en passant demandent chacun leur propre geste.
- **Les licences des modèles.** Certaines pages Quaternius mêlent CC0 et licence maison : vérifier chaque pack au téléchargement.
- **Le poids des fichiers.** Modèles et textures alourdissent l'historique git : une raison de plus pour un dépôt séparé.

## Avant de démarrer

- [ ] Créer le dépôt, au lancement du projet (toi).
- [ ] Autoriser quaternius.com dans le réseau de l'environnement de la session qui démarrera ; si les téléchargements passent par un autre domaine, la session le nommera.
- [x] Écrire le `CLAUDE.md` du nouveau dépôt : CLAUDE.md du nouveau dépôt, prêt à copier.
- [ ] Du son (pièce posée, pendule) : à décider au niveau 2.

## Sources

Pages trouvées par recherche le 29 oct. 2026 ; la plupart n'ont pas pu être ouvertes depuis la session qui a écrit ce doc.

- [three.js : CCDIKSolver](https://threejs.org/docs/pages/CCDIKSolver.html)
- [Forum three.js : IK sur des modèles glTF](https://discourse.threejs.org/t/ik-algorithm-for-gltf-or-glb-models/11168)
- [Quaternius Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html)
- [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html)
- [Godot : OS, execute\_with\_pipe](https://docs.godotengine.org/fr/4.5/classes/class_os.html)
- [Godot : retargeting de squelettes 3D](https://docs.godotengine.org/en/4.5/tutorials/assets_pipeline/retargeting_3d_skeletons.html)
- [Godot : TwoBoneIK3D](https://godot-pl.readthedocs.io/pl/4.x/classes/class_twoboneik3d.html)
- [Contrat de licence Unreal : licences non compatibles](https://conductatlas.com/platform/unreal-engine/unreal-engine-eula/provision/CA-P-059494/gpl-and-creative-commons-incompatibility-examples/) (source secondaire)
- [FAQ de la GPL, « Mere aggregation »](https://www.gnu.org/licenses/gpl-faq.html#MereAggregation) (citée de seconde main)

# CLAUDE.md du nouveau dépôt

À copier tel quel à la racine du nouveau dépôt, à sa création, sous le nom `CLAUDE.md`.

```markdown
# Scène 3D de ShallowRed — consignes de travail

Ce fichier fait autorité dans ce dépôt. Il est écrit pour un agent qui reprend sans contexte. Le pourquoi de chaque décision vit dans le doc de cadrage, lisible par le connecteur Claude Docs : https://claude.ai/artifact/7QgYdTA6WivPFV64pEzKQd

## Ce que tu construis

Une page web où deux personnages stylisés, assis à une table, jouent physiquement une partie d'échecs : le bras va chercher la pièce, la soulève, la pose. Un spectacle, pas un outil de jeu.

- **Rejouer un PGN** : n'importe quel PGN, collé ou ouvert ; quelques parties fournies en exemple. C'est le premier mode, parce qu'il n'a aucun moteur à piloter.
- **Moteur contre moteur en direct** : ShallowRed contre lui-même d'abord, d'autres moteurs plus tard.
- **Humain contre moteur dans la 3D** : gardé en tête, non prioritaire. Ne rien construire qui l'empêche — les pièces devront un jour se sélectionner à la souris —, et rien construire pour lui.

## Décisions prises — ne pas les rouvrir

Tranchées par Théo, le propriétaire, le 29 oct. 2026. Les rouvrir demande un fait technique nouveau, pas une préférence.

- **three.js, dans le navigateur, dans ce dépôt séparé.** Godot a été écarté : sans animateur humain, tout s'écrit en code, et three.js se vérifie dans une session et se revoit par un lien. Godot ne redeviendrait candidat qu'au niveau 3, avec Théo dans son éditeur.
- **Licence AGPL-3.0-or-later**, comme le moteur. Toute dépendance de code doit être compatible : MIT, BSD, Apache-2.0, GPL-3.0, AGPL-3.0. Modèles et animations : CC0. En cas de doute, ne pas l'ajouter et demander.
- **Personnages stylisés**, pas photoréalistes : les packs Quaternius Universal Base Characters et Universal Animation Library. Leur licence se vérifie pack par pack sur la page de téléchargement : certaines pages mêlent CC0 et licence maison.
- **Niveau visé : 2.** Le 3 se décide après avoir vu le 2.
- **Pendule pendant un geste : au choix avant la partie**, arrêtée ou qui tourne. Le défaut reste à confirmer par Théo ; d'ici là, arrêtée.
- **Cadence en direct : pendule réglable avant la partie**, affichée dans la scène.

## Les niveaux de rendu

Chaque niveau reprend le précédent : ne jamais écrire pour un niveau ce qu'il faudrait jeter au suivant.

1. **Échiquier animé** : table, plateau, pièces, ombres ; la pièce se soulève, suit un arc et se pose. Personne dans la scène.
2. **Deux joueurs assis** : ils respirent, regardent le plateau ; le bras va chercher la pièce, qui suit la main. Des gestes un peu mécaniques sont acceptés.
3. **Scène de film** : saisie entre pouce et index, prises posées à côté du plateau, caméra de mise en scène. Pas avant une décision de Théo.

## Le moteur

ShallowRed vit dans `theodubus/chess`, sous AGPL. **Ce dépôt ne le modifie jamais** : la seule frontière est UCI, et rien dans le moteur ne s'écrit pour une interface (Théo, 27 oct. 2026). Un besoin côté moteur se dit dans une issue de `theodubus/chess`, jamais par un changement.

- **Ce qu'il accepte et ce qu'il émet** : `ui/CLAUDE.md` de `theodubus/chess`, section « Le moteur, tel qu'il est réellement ». Ne pas présumer d'autres commandes. Trois pièges : `score cp` est du point de vue du camp au trait ; `bestmove 0000` veut dire aucun coup légal ; une séquence `position … moves` qui contient un coup illégal est rejetée en entier.
- **Dans le navigateur** : le binaire du moteur compilé en WebAssembly par `ui/dev/build-wasm.mjs`, et son transport dans `ui/src/engine/web/` — le module à fils (`threads/`) et le repli à un fil. Ce code est AGPL, de Théo : le reprendre en copie, en notant en tête de fichier le commit d'origine (`0f28867`, fusion de la PR #234, au 29 oct. 2026).
- **Le module se construit** depuis `theodubus/chess` à un commit épinglé, avec les mêmes commandes que `.github/workflows/pages.yml`, et ne se publie que si `ui/dev/wasm-check.mjs` rend la transcription du binaire natif au nœud près. Jamais d'autres options de compilation : ce serait un autre moteur sous le même nom.
- **La voie à fils exige une page isolée** (COOP et COEP), posée sur GitHub Pages par un service worker (`ui/pages/coi-sw.js`, `ui/pages/register-coi-sw.js`). Conséquence : aucune ressource d'un autre domaine — police, script, modèle — sans en-tête CORP. Tout s'héberge dans ce dépôt.
- **La force n'est pas l'enjeu** : en WebAssembly, le moteur joue moins fort qu'en natif, et c'est accepté.

## Le déroulé d'un coup

La partie — règles avec chess.js, pendules, fin de partie — produit un coup ; la file de gestes le décompose ; la scène le joue, puis signale « geste fini » ; alors seulement la pendule reprend et le coup suivant part. En mode PGN, aucun moteur : le lecteur de PGN remplace le pilote UCI.

- **Chaque coup spécial a son geste** : prise (la pièce prise quitte le plateau), roque (le roi, puis la tour), promotion (le pion part, la nouvelle pièce arrive), prise en passant (le pion pris n'est pas sur la case d'arrivée).
- **La scène suit la partie, jamais l'inverse** : après chaque coup, la position des pièces 3D égale celle de chess.js, et un test le vérifie à chaque demi-coup.
- **L'animation avance par pas fixes, pas à l'horloge murale** : deux captures du même instant donnent la même image.

## Comment Théo revoit le travail

Théo n'a pas de compétences en animation 3D et ne touche pas au code de la scène : il regarde et dit ce qui cloche. Le naturel d'un mouvement ne se juge pas sur une image fixe ; c'est lui qui en juge.

- **Chaque étape se termine par un lien** : la page publiée sur GitHub Pages, ouverte sur téléphone comme sur ordinateur.
- **Avant de lui montrer quoi que ce soit, tu regardes toi-même** : Playwright et Chromium sans écran rendent le WebGL en logiciel (SwiftShader, vérifié le 29 oct. 2026). Une suite de captures à pas fixe sert de planche. Ne jamais dire qu'on a regardé une image qu'on n'a pas vue.
- **Un panneau de réglages dans la page** (lil-gui, MIT) : caméra, lumières, vitesse des gestes. Théo règle et envoie les valeurs ; elles entrent dans un fichier de configuration versionné.

## Règles de travail

- Les tests s'écrivent en même temps que le code.
- **Une position d'échecs de test se construit et se vérifie avec chess.js**, jamais par raisonnement : le dépôt du moteur a payé six fois pour cette règle.
- Commentaires en français, code et identifiants en anglais ; un commentaire explique pourquoi, pas quoi.
- Les heures s'écrivent à l'heure de Paris.
- Fusion en `merge`, jamais en `squash`.
- Ne jamais affirmer l'état d'un système externe — CI, déploiement, licence — sans l'avoir interrogé.
- Chaque modèle ou animation ajouté entre dans `ASSETS.md` : source, licence lue sur la page de téléchargement, date.
- Les branches distantes à supprimer se signalent à Théo à chaque point de récap : le jeton de session ne peut pas les supprimer.

## Par où commencer

Dans cet ordre. Chaque étape tourne, et Théo l'a vue, avant la suivante.

1. **Le squelette** : Vite, TypeScript, three.js ; lint, typecheck et tests en CI ; publication sur GitHub Pages.
2. **Niveau 1 en PGN** : la table, le plateau, les pièces, la lecture d'un PGN avec lecture, pause, pas à pas et vitesse. Les pièces viennent d'un modèle CC0 vérifié, ou sont générées en code (profils de révolution ; le cavalier demande un modèle). Fini quand : un PGN de test — les deux roques, une prise en passant, une promotion avec prise, un mat, construit et vérifié par chess.js — se rejoue de bout en bout ; la scène égale chess.js à chaque demi-coup, par un test automatique ; Théo a validé le lien.
3. **Niveau 1 en direct** : ShallowRed contre lui-même en WebAssembly, pendule réglable, pendule arrêtée ou qui tourne pendant les gestes. Fini quand : une partie entière se joue sans divergence entre la scène, chess.js et le moteur, sur la voie à fils comme sur le repli.
4. **Niveau 2** : les personnages, d'abord assis et au repos, puis le bras qui va chercher la pièce. Les critères de fin se fixent avec Théo, sur ce qu'il a vu.

## Accès réseau

L'environnement de la session doit autoriser `quaternius.com`, et le domaine de ses téléchargements s'il diffère. Une requête refusée se signale à Théo en nommant l'hôte, sans contournement.
```
