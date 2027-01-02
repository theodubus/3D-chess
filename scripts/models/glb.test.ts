import { describe, expect, it } from 'vitest';
import { GlbWriter, found, readGlb } from './glb.ts';

describe('GlbWriter et readGlb', () => {
  it('relisent les lignes écrites, de chaque type, malgré leur pas et leur bourrage', () => {
    const writer = new GlbWriter();
    const bones = writer.add(new Uint8Array([1, 2, 3, 4, 5, 6]), { componentType: 5121, count: 6, type: 'SCALAR' });
    const normals = writer.add(new Int8Array([127, 0, -127, 0, 1, 2, 3, 0]), { componentType: 5120, count: 2, type: 'VEC3' }, { byteStride: 4 });
    const places = writer.add(new Float32Array([0.5, -1, 2]), { componentType: 5126, count: 1, type: 'VEC3' });
    const corners = writer.add(new Uint16Array([0, 513]), { componentType: 5123, count: 2, type: 'SCALAR' });
    const file = writer.file({ asset: { version: '2.0', copyright: 'é' } });

    expect(file.readUInt32LE(8)).toBe(file.length);
    expect(file.length % 4).toBe(0);
    const { model, rowsOf } = readGlb(file);
    expect(model).toMatchObject({ asset: { version: '2.0', copyright: 'é' } });
    expect(rowsOf(bones)).toEqual([[1], [2], [3], [4], [5], [6]]);
    expect(rowsOf(normals)).toEqual([[127, 0, -127], [1, 2, 3]]);
    expect(rowsOf(places)).toEqual([[0.5, -1, 2]]);
    expect(rowsOf(corners)).toEqual([[0], [513]]);
  });
});

describe('addBytes', () => {
  it('range une image telle quelle, et dit dans quelle vue la lire', () => {
    const writer = new GlbWriter();
    writer.add(new Uint8Array([1]), { componentType: 5121, count: 1, type: 'SCALAR' });
    const view = writer.addBytes(Buffer.from('image'));
    const file = writer.file({});
    const { bufferViews: { [view]: kept } } = readGlb(file).model;
    // Huit octets d'image, bourrage compris, finissent le fichier.
    expect(kept).toEqual({ buffer: 0, byteOffset: 4, byteLength: 5 });
    expect(file.subarray(-8, -3).toString()).toBe('image');
  });
});

describe('found', () => {
  it('rend ce qu’on lui donne, même nul, et refuse ce qui manque', () => {
    expect(found(0, 'zéro')).toBe(0);
    expect(() => { found(undefined, 'paume'); }).toThrow('absent du modèle : paume');
  });
});
