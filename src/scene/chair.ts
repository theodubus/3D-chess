import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';

/** La chaise du joueur assis du côté des blancs, posée sur le sol. */
export function createChair(): Group {
  const chair = new Group();
  chair.name = 'chair';
  const wood = new MeshStandardMaterial({ color: 0x5b3a24, roughness: 0.7 });
  const add = (size: [number, number, number], at: [number, number, number]) => {
    const part = new Mesh(new BoxGeometry(...size), wood);
    part.position.set(...at);
    part.castShadow = true;
    part.receiveShadow = true;
    chair.add(part);
  };
  add([0.44, 0.035, 0.42], [0, 0.425, 0.72]);
  for (const x of [-0.2, 0.2]) {
    add([0.035, 0.41, 0.035], [x, 0.205, 0.53]);
    add([0.035, 0.92, 0.035], [x, 0.46, 0.92]);
  }
  for (const y of [0.6, 0.72, 0.84]) add([0.38, 0.05, 0.02], [0, y, 0.92]);
  return chair;
}
