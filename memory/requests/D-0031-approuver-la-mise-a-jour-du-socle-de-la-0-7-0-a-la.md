<!-- socle: couche=demandes zone=publique -->
# D-0031 — Approuver la mise à jour du socle de la 0.7.0 à la 0.8.1

> date : 2027-01-02

## Décision demandée

Accepter les 39 fichiers protégés que la mise à jour du socle, de la version 0.7.0 à la
version 0.8.1, a changés dans le projet.

## Contexte

**Le projet.** 3D-chess est une page web en 3D où deux personnages stylisés, assis à une
table, jouent une partie d'échecs en déplaçant les pièces à la main.

**Le chantier.** Le socle est l'outil qui garde la mémoire du projet et contrôle le travail
de l'agent ; le projet en a la version 0.7.0 depuis son installation, le 29 décembre 2026.
Le 2 janvier 2027, tu as demandé de le mettre à jour. L'installeur de la 0.8.1 est passé ;
il reste à accepter ce qu'il a posé, puis à le fusionner.

**La question.** Le socle se protège lui-même : l'agent ne peut pas changer ses fichiers
sans que tu les acceptes, chacun par son empreinte, la somme de contrôle de son contenu.
Une mise à jour en change beaucoup d'un coup, d'où cette demande.

Ce qui change pour le projet, en trois points :

- **Les contrôles des tests voient plus de choses.** Un test écrit avec une table de
  valeurs (`it.each`, que ce projet emploie) se garde maintenant comme les autres : changer
  son assertion ou le supprimer est refusé sans ton accord. Avant, cela passait sans un mot.
- **Une autorisation s'ajoute aux réglages de Claude Code**, dans `.claude/settings.json` :
  la commande par laquelle l'agent fusionne une pull request de ce dépôt ne te demandera plus
  de confirmation en mode automatique. Tu as donné ce droit de fusionner à l'agent le
  29 décembre 2026 ; les conditions ne bougent pas : sa propre pull request, sa CI verte, sa
  revue faite, aucune demande en attente sur son contenu.
- **Le reste corrige le socle** : 18 notes de version, dont aucune ne demande de geste ici.
  L'une relève de 75 à 80 % le plafond de la semaine au-delà duquel une session programmée
  attend ; elle est sans effet ici, où tu l'as réglé à 85 %.

La politique d'autonomie, qui dit ce que l'agent fait seul, et les garde-fous du projet n'ont
pas changé. Un fichier non protégé s'ajoute aussi, des règles de branche à importer sur
GitHub, inutiles ici, où la branche par défaut est déjà protégée.

## Éléments cités

- `.claude/settings.json` sha256:04f8ad3adf7d3964
- `.claude/skills/socle-handoff/SKILL.md` sha256:2d27b12990ff5f94
- `.socle/adapter.toml` sha256:2d1e66d279db9e89
- `.socle/engine.lock` sha256:7ef19d643fb6655b
- `.socle/engine/socle/CHANGES.en.md` sha256:70f47ad4e5c7f15e
- `.socle/engine/socle/CHANGES.md` sha256:056869420841cc3b
- `.socle/engine/socle/FORMAT.md` sha256:ea70793d97109576
- `.socle/engine/socle/HELP.en.md` sha256:183d82f3645c0f46
- `.socle/engine/socle/HELP.md` sha256:c28cfe76bb9ef51b
- `.socle/engine/socle/HOW-IT-WORKS.en.md` sha256:22847188f3b8ae01
- `.socle/engine/socle/HOW-IT-WORKS.md` sha256:0f1c69e3775f83f5
- `.socle/engine/socle/REFERENCE.en.md` sha256:f40958c0516df925
- `.socle/engine/socle/REFERENCE.md` sha256:1283953051bdcde2
- `.socle/engine/socle/__init__.py` sha256:5082df6354874b0c
- `.socle/engine/socle/adapters/README.md` sha256:373d04a0a1b18a5c
- `.socle/engine/socle/adapters/javascript.toml` sha256:2d1e66d279db9e89
- `.socle/engine/socle/adapters/ruby.toml` sha256:37cb51aaff132e61
- `.socle/engine/socle/checks_memory.py` sha256:26c93a13e36dd181
- `.socle/engine/socle/checks_tests.py` sha256:c816cd7ab5782791
- `.socle/engine/socle/config.py` sha256:c4a025e49c6042ed
- `.socle/engine/socle/consumption.py` sha256:3f719ca1aecb085c
- `.socle/engine/socle/handoff.py` sha256:c3702ee453b86505
- `.socle/engine/socle/hooks.py` sha256:3a6bfe24b975fb2e
- `.socle/engine/socle/installer.py` sha256:e650f32989c92488
- `.socle/engine/socle/links.py` sha256:edb3734de5b07455
- `.socle/engine/socle/messages_en.py` sha256:ab4cd7be64ffdf8e
- `.socle/engine/socle/mutation.py` sha256:fcc921100bbc4022
- `.socle/engine/socle/public_copy.py` sha256:3cbc13317eea6e40
- `.socle/engine/socle/review.py` sha256:6d40a32902d52da3
- `.socle/engine/socle/roadmap.py` sha256:b92fdea34baf6e12
- `.socle/engine/socle/selftest.py` sha256:a195e5d143c346da
- `.socle/engine/socle/state.py` sha256:7c433f20eaaed1de
- `.socle/engine/socle/templates/policy.en.toml` sha256:aa94e2a5b6c5913d
- `.socle/engine/socle/templates/policy.toml` sha256:cc1367a940c00841
- `.socle/engine/socle/templates/skills/socle-handoff/SKILL.en.md` sha256:23278a87889b5014
- `.socle/engine/socle/templates/skills/socle-handoff/SKILL.md` sha256:2d27b12990ff5f94
- `.socle/engine/socle/tests_reader.py` sha256:a4e7b3ca9ee24756
- `.socle/engine/socle/utils.py` sha256:f3f4966473427f52
- `.socle/engine/socle/verification.py` sha256:7fb283b9d2ad234c

## Où regarder

- [Les notes de version du socle 0.8.1](https://github.com/theodubus/socle/blob/d74941152c174d94943955163f1595dfbb52eb98/socle/CHANGES.md) :
  ce que chaque correction change ; les parties 0.7.1 à 0.8.1 sont nouvelles pour ce projet.
- [Ce que la branche change](https://github.com/theodubus/3D-chess/compare/main...claude/fervent-allen-wv2lhy),
  au fichier `.claude/settings.json` : les cinq lignes de l'autorisation de fusionner, seul
  changement qui touche à ce que l'agent peut faire.

## Options

- **Accepter la mise à jour.** Effort : aucun pour toi, l'agent fusionne. Risque : faible ; un
  contrôle plus strict peut refuser plus tard un travail qu'il laissait passer. Réversible :
  une autre demande remettrait la version d'avant.
- **Rester en 0.7.0.** Effort : aucun. Risque : les tests à table de valeurs restent hors du
  contrôle, et les défauts corrigés restent là. Réversible : la mise à jour se refait quand
  tu veux.

## Conséquences

- Si tu valides : l'agent consigne ta réponse, attend la CI verte et fusionne la mise à jour.
- Si tu refuses : l'agent retire ces fichiers de la branche, et le projet reste en 0.7.0.
- Sans réponse : la pull request reste ouverte, sa CI rouge sur ce seul contrôle, et rien ne
  se fusionne ; les lots suivants attendent, une seule pull request étant ouverte à la fois.

## Recommandation

Valider.

Vérifié : avec le moteur 0.8.1, la compilation, les tests du projet et tous les contrôles
rapides du socle passent, sauf celui qui attend cette réponse ; aucun test à table de valeurs
n'est refusé ; la politique et les garde-fous n'ont pas changé d'une ligne.

Supposé : que le prochain balayage de mutation, la mesure hebdomadaire de ce que les tests
attrapent, prévu mardi 5 janvier, tourne sans encombre sous la nouvelle version ; il n'a pas
été relancé.

## Réponses possibles

- `valider` — accepter ces 39 fichiers ; l'agent fusionne la mise à jour, sa CI verte.
- `refuser` — garder la version 0.7.0 ; l'agent retire la mise à jour de la branche.
- `contexte-insuffisant` — la demande revient à l'agent, qui la réécrit en une demande qui la remplace.
