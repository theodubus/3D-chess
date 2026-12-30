<!-- socle: couche=demandes zone=publique -->
# D-0020 — Puis-je supprimer l'ancien calcul de la prise et ses tests ?

> date : 2026-12-30 · forme : séance

## Question posée

Puis-je supprimer l'ancien calcul de la prise et ses onze tests ? La page ne s'en sert plus.

Ce que la question désigne (B-0025) : `seekGrasp`, `chooseGrasp` et `pickGrasp`, dans `src/scene/grasp.ts`, et leurs tests dans `src/scene/grasp.test.ts`. Ils sont dix, et non onze, l'agent les ayant mal comptés :

- garde la prise la plus naturelle quand rien ne gêne
- en change pour ne rien toucher, d’aussi peu que possible
- tient compte de ce qui entoure la main à chaque endroit, et de ce qu’il reste à essayer ensuite
- cherche aussi par petits bouts, jusque dans un dernier essai qui en demande plusieurs
- prend celle qui touche le moins quand toutes touchent, à tous les endroits ensemble
- garde la prise la plus naturelle si elle passe partout
- en change d’aussi peu que possible pour passer partout
- prend la moins mauvaise quand aucune ne passe
- dit à chaque endroit au-delà de quoi la prise ne vaut plus rien, et cesse alors d’en compter
- n’essaie pas sans fin une prise qui passe aux premiers endroits et se refuse ailleurs
