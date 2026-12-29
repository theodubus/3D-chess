<!-- socle: couche=decisions zone=publique -->
# ADR-0008 — Une prise se mène d'un seul mouvement : la pièce qui prend part d'abord, et l'autre s'écarte à temps

> statut : acceptée · date : 2026-12-29 · lu : decisions@7fa2ec5f

## Contexte

Théo trouve bizarre que la pièce prise aille d'abord jusqu'à la table, et que l'autre ne parte
qu'ensuite (J-2026-12-29-AJ@f07984c3). C'est la règle d'ADR-0003@9411f757, un geste à la fois.
T-0012@570d1084 veut un seul mouvement, sans que rien se touche.

## Décision

- La pièce qui prend part aussitôt, et suit sans s'arrêter le trajet d'ADR-0006@cfb4d352, comme si la
  case était vide. C'est l'autre qui s'adapte.
- La pièce prise part le plus tard possible, à condition que les deux gardent toujours 3 mm d'écart,
  et au plus tard aux trois quarts du geste de l'autre : c'est le cas de la prise en passant, où rien
  ne presse.
- Elle s'écarte au plus bas. Si l'autre vient droit sur elle, aucun départ ne suffit : elle s'enlève
  alors par-dessus, d'aussi peu et aussi doucement que possible. Dans les parties en exemple, c'est
  le cas d'une prise sur cinq.
- L'ordre des gestes d'un coup ne change pas. En commençant un geste, la lecture annonce le suivant ;
  quand la scène reconnaît une prise, elle mène les deux ensemble. Le premier finit quand la pièce
  prise quitte sa case, le second quand tout est posé.

Cela remplace, pour les prises seulement, « un geste à la fois » d'ADR-0003@9411f757. Le roque et la
promotion enchaînent toujours leurs gestes un par un.

## Conséquences

Une prise dure environ une seconde, contre une et demie. Le calcul se fait au début du coup, quand
rien ne bouge encore. Au niveau 2, une main pourra mener les deux pièces. La pendule du mode en direct
se branchera sur la fin du dernier geste. Les constantes sont dans `src/scene/carry.ts` ; pour revenir
en arrière, il suffit que la lecture n'annonce plus le geste suivant.
