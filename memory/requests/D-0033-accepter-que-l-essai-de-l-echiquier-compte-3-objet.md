<!-- socle: couche=demandes zone=publique -->
# D-0033 — Accepter que l'essai de l'échiquier compte 3 objets au lieu de 65

> date : 2027-01-02 · forme : séance

## Question posée

Ouvre une session neuve et écris l'une des deux phrases :
- « reprends, d'accord pour le test de l'échiquier » : les tests sur la posture des joueurs, puis le regroupement des cases s'il reste de la marge. Tu acceptes alors que le test « reçoit l'ombre des pièces, et porte la sienne sur la table » compte 3 objets au lieu de 65.
- « reprends » : les tests sur la posture seulement ; le regroupement des cases attendra ton accord.

Le test, dans `src/scene/board.test.ts` : « reçoit l’ombre des pièces, et porte la sienne sur la table ». Valeur avant : 65. Valeur après : 3. (T-0077)
