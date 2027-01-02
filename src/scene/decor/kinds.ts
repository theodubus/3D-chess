import { type BufferGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D } from 'three';

/**
 * Ce qu'un objet du fichier d'un décor dit être, dans `extras.kind` :
 * - `surface` et `floor`, une masse de la pièce, sa lumière cuite ; le sol montre en plus ce que cachaient les murs effacés ;
 * - `glow`, ce qui luit de soi, `gain` fois sa couleur ; `plain`, ce que la lampe de la table éclaire en direct ;
 * - `beam`, l'air éclairé sous elle ; `halo`, l'image de l'air qui luit autour des autres ;
 * - `logs`, les bûches d'un feu ; `cat`, un chat qui dort ;
 * - `table`, `chair` et `cushion`, le mobilier des joueurs, dit vu de la place des blancs ; un coussin dit la sienne, `color`.
 */
export type Kind = 'surface' | 'floor' | 'glow' | 'plain' | 'beam' | 'halo' | 'logs' | 'cat' | 'table' | 'chair' | 'cushion';

/** Une maille telle que la lit three.js : une matière, éclairée ou non. */
export type Part = Mesh<BufferGeometry, MeshStandardMaterial | MeshBasicMaterial>;

/** Les mailles d'un objet du fichier, lui compris. */
export function partsOf(object: Object3D): Part[] {
  const parts: Part[] = [];
  object.traverse((part) => {
    if (part instanceof Mesh && (part.material instanceof MeshStandardMaterial || part.material instanceof MeshBasicMaterial)) parts.push(part as Part);
  });
  return parts;
}

/** La seule maille d'un objet du fichier, et sa matière. */
export function partOf(object: Object3D): Part {
  const [part] = partsOf(object);
  if (part !== object) throw new Error(`une maille attendue : ${object.name}`);
  return part;
}
