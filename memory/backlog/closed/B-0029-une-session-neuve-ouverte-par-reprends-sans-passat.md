<!-- socle: couche=backlog zone=publique -->
# B-0029 — Une session neuve ouverte par « Reprends » sans passation laisse ouverte la session d'avant, que la plateforme dit blocked, alors qu'une reprise avec passation l'archive

> statut : fait · origine : J-2026-12-30-AJ · pour : socle · lu : backlog@bd64089a · ref : ce commit

Une session cloud finit son lot, fusionne sa pull request, et laisse une question à l'humain, à qui elle demande d'y répondre « dans une session neuve commençant par “reprends” ». Aucune passation n'est écrite : il ne reste rien à mener sans lui. La plateforme la classe `blocked`.

L'humain ouvre la session neuve et écrit « Reprends ». `python3 .socle/socle handoff check` y répond « aucune passation n'attend », et imprime la consigne d'archivage, qui finit par :

> Une session `blocked` ou `review_ready` reste : l'humain y a peut-être une réponse à donner.

L'agent l'applique : la session d'avant reste dans la liste de l'humain, alors que sa question attend dans la nouvelle.

Attendu : ce que disent les étapes d'une reprise avec passation, qui archivent une session `blocked` « puisqu'elle attendait cette reprise », et les autres « même si une question y attend l'humain : sa demande est dans la mémoire, et la session qui reprend la porte ». La note 2026-12-22-b a corrigé ce cas pour elles, pas pour la session neuve sans passation.

Ce que ça coûte : une session finie de plus dans la liste à chaque lot qui se termine par une question, à archiver à la main. Le récap ne demande de nommer que les sessions archivées : celle qu'on laisse, et pourquoi, ne se dit nulle part.

Vu avec le socle 0.7.0.

## Satisfait quand

- [x] l'humain a envoyé l'issue
