import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';

// Les longueurs de la scène sont en mètres : les personnages assis auront une
// taille humaine sans facteur d'échelle.
export const TABLE = {
  width: 1.1,
  depth: 0.8,
  height: 0.74,
  topThickness: 0.04,
  legSide: 0.06,
  legInset: 0.05,
} as const;

/** La table, posée sur le sol (y = 0) et centrée à l'origine. */
export function createTable(): Group {
  const table = new Group();
  table.name = 'table';
  const wood = new MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.6 });

  const top = new Mesh(new BoxGeometry(TABLE.width, TABLE.topThickness, TABLE.depth), wood);
  top.name = 'table-top';
  top.position.y = TABLE.height - TABLE.topThickness / 2;
  table.add(top);

  const legHeight = TABLE.height - TABLE.topThickness;
  const legGeometry = new BoxGeometry(TABLE.legSide, legHeight, TABLE.legSide);
  const legX = TABLE.width / 2 - TABLE.legInset - TABLE.legSide / 2;
  const legZ = TABLE.depth / 2 - TABLE.legInset - TABLE.legSide / 2;
  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      const leg = new Mesh(legGeometry, wood);
      leg.name = 'table-leg';
      leg.position.set(sideX * legX, legHeight / 2, sideZ * legZ);
      table.add(leg);
    }
  }

  table.traverse((object) => {
    object.castShadow = true;
    object.receiveShadow = true;
  });
  return table;
}
