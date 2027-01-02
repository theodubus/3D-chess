import { MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { partOf } from '../../src/scene/decor/kinds';
import { readGlb } from '../models/glb.ts';
import { ModelWriter, type Piece } from './model.ts';

const triangle: Pick<Piece, 'attributes' | 'index'> = {
  attributes: {
    POSITION: { values: new Int16Array([0, 0, 0, 100, 0, 0, 0, 200, -50]), width: 3 },
    _LIGHT: { values: new Uint8Array([255, 0, 0, 51, 0, 255, 0, 0, 0, 0, 255, 0]), width: 4, normalized: true },
  },
  index: [0, 1, 2],
};

describe('ModelWriter', () => {
  it('écrit ce que relit three.js : places, nombres par point, autre forme, et ce que chaque objet dit de lui', async () => {
    const writer = new ModelWriter();
    const child: Piece = { name: 'moustaches', extras: { light: [1, 2] }, ...triangle };
    const root = writer.add({
      name: 'coussin',
      extras: { kind: 'cushion', ease: [0, 1] },
      at: [1, 2, 3],
      scale: [0.01, 0.01, 0.01],
      ...triangle,
      target: { POSITION: { values: new Int16Array([0, 0, 10, 0, 0, 10, 0, 0, 10]), width: 3 } },
      skin: { color: [0.5, 0.25, 1], rough: 0.4, metal: 1, both: true },
      children: [child],
    });
    const file = writer.file([root], 'CC0');
    const { scene } = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, '');
    const [object] = scene.children;
    if (!object) throw new Error('fichier vide');
    const part = partOf(object);

    expect(part.userData).toMatchObject({ kind: 'cushion', ease: [0, 1] });
    expect(part.position.toArray()).toEqual([1, 2, 3]);
    expect(part.children.map(({ name, userData }) => [name, userData.light as unknown])).toEqual([['moustaches', [1, 2]]]);
    const [position, light] = [part.geometry.getAttribute('position'), part.geometry.getAttribute('_light')];
    expect([position.getX(1), position.getY(2), position.getZ(2)]).toEqual([100, 200, -50]);
    expect([light.getX(0), light.getW(0), light.getZ(2)].map((value) => Math.round(value * 100))).toEqual([100, 20, 100]);
    expect(part.geometry.morphAttributes.position?.[0]?.getZ(1)).toBe(10);
    expect(part.geometry.boundingBox?.max.y).toBe(200);
    expect(part.material).toBeInstanceOf(MeshStandardMaterial);
    expect(part.material).toMatchObject({ roughness: 0.4, metalness: 1, side: 2 });
    expect(part.material.color.toArray()).toEqual([0.5, 0.25, 1]);
  });

  it('n’écrit qu’une fois une image et une matière partagées, et garde les grands rangs', async () => {
    const writer = new ModelWriter();
    const image = `data:image/webp;base64,${Buffer.from('image').toString('base64')}`;
    const far = { attributes: { POSITION: { values: new Float32Array(3 * 70000), width: 3 as const } }, index: [0, 1, 69999] };
    const ranks = [writer.add({ name: 'un', extras: {}, ...triangle, skin: { map: image, unlit: true } }), writer.add({ name: 'deux', extras: {}, ...far, skin: { map: image, unlit: true } })];
    expect(ranks).toEqual([0, 1]);
    const { model } = readGlb(writer.file(ranks, 'CC0'));
    expect(model).toMatchObject({ images: [{ mimeType: 'image/webp' }], textures: [{ extensions: { EXT_texture_webp: { source: 0 } } }] });
    expect(model.materials).toEqual([expect.objectContaining({ extensions: { KHR_materials_unlit: {} } })]);
    expect(model.accessors.map(({ componentType }) => componentType)).toContain(5125);
    const bare = new ModelWriter();
    const file = bare.file([bare.add({ name: 'nu', extras: {}, ...triangle, skin: { unlit: true } })], '');
    const { scene } = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, '');
    expect(scene.children[0] && partOf(scene.children[0]).material).toBeInstanceOf(MeshBasicMaterial);
  });
});
