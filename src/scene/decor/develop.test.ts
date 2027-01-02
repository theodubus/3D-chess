import { gzipSync } from 'node:zlib';
import { CustomToneMapping, Group, ShaderChunk, Texture, type WebGLRenderer } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Decor } from './decor';
import { decorFinder, develop, unpacked } from './develop';
import salon from './salon.json';

const reflected = new Texture();
// Photographier demande une vraie carte graphique.
vi.mock('three', async (original) => ({
  ...(await original<object>()),
  PMREMGenerator: class {
    fromScene() {
      return { texture: reflected };
    }
    dispose() {
      // Rien à rendre.
    }
  },
}));

const renderer = () => ({ toneMapping: 0, toneMappingExposure: 1 }) as unknown as WebGLRenderer;
const answer = (body: Uint8Array<ArrayBuffer>, status = 200) => vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(body, { status }))));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('develop', () => {
  it('règle la pellicule et garde le reflet de la pièce', () => {
    const [view, decor] = [renderer(), new Decor(new Group(), salon)];
    develop(view, decor);
    expect(view).toMatchObject({ toneMapping: CustomToneMapping, toneMappingExposure: 1.4 });
    expect(decor.reflection).toBe(reflected);
    // Si three.js change ces lignes, la pellicule du salon ne se poserait plus, sans rien dire.
    expect(ShaderChunk.tonemapping_pars_fragment).toContain('pow(AgXToneMapping(color)');
  });
});

describe('unpacked', () => {
  it('déplie un fichier compressé, et rend tel quel celui qu’un serveur a déjà déplié', async () => {
    const plain = new Uint8Array(Buffer.from('glTF et le reste'));
    for (const body of [plain, new Uint8Array(gzipSync(plain))]) {
      answer(body);
      expect(Buffer.from(await unpacked('salon.bin')).toString()).toBe('glTF et le reste');
    }
  });

  it('refuse une page d’erreur', async () => {
    answer(new Uint8Array(), 404);
    await expect(unpacked('salon.bin')).rejects.toThrow('salon.bin : 404');
  });
});

describe('decorFinder', () => {
  it('ne cherche le décor qu’à la demande, et le rend monté', async () => {
    answer(new Uint8Array([1, 2]));
    const parseAsync = vi.fn(() => Promise.resolve({ scene: new Group() }));
    const find = decorFinder({ parseAsync } as never, 'salon.bin', salon, renderer());
    expect(fetch).not.toHaveBeenCalled();
    const decor = await find();
    expect(decor).toBeInstanceOf(Decor);
    expect(decor?.reflection).toBe(reflected);
    expect(vi.mocked(fetch).mock.calls).toEqual([['salon.bin']]);
  });

  it('s’en passe s’il manque, et le dit à la console', async () => {
    const error = vi.spyOn(console, 'error').mockReturnValue();
    answer(new Uint8Array(), 404);
    expect(await decorFinder({} as never, 'salon.bin', salon, renderer())()).toBeUndefined();
    expect(error).toHaveBeenCalledOnce();
  });
});
