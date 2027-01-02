import { CustomToneMapping, PMREMGenerator, ShaderChunk, Vector3, type WebGLRenderer } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Decor } from './decor';
import type { DecorPlan } from './plan';

// La pellicule : AgX, qui garde leur nuance aux ombres et ne brûle pas une lampe, un peu plus contrastée et colorée.
// three.js laisse cette place à qui veut la sienne ; elle se prend avant qu'il écrive un seul programme.
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    vec3 film = pow(AgXToneMapping(color), vec3(1.2)) * 1.11;
    return clamp(mix(vec3(dot(film, vec3(0.2126, 0.7152, 0.0722))), film, 1.1), 0.0, 1.0);
  }`,
);

/** Où se tient l'œil qui photographie la pièce : au-dessus de l'échiquier. */
const ABOVE = new Vector3(0, 1.05, 0);

/** Règle le rendu pour ce décor, et photographie ce que sa pièce renvoie sur la table et les joueurs. */
export function develop(renderer: WebGLRenderer, decor: Decor): void {
  renderer.toneMapping = CustomToneMapping;
  renderer.toneMappingExposure = decor.plan.exposure;
  const maker = new PMREMGenerator(renderer);
  decor.alone((scene) => maker.fromScene(scene, 0.02, 0.05, 20, { position: ABOVE }).texture);
  maker.dispose();
}

/** Lit ce fichier en entier, et le déplie s'il est compressé. */
export async function unpacked(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} : ${String(response.status)}`);
  const bytes = await response.arrayBuffer();
  const [first, second] = new Uint8Array(bytes);
  // Un serveur peut l'avoir déjà déplié.
  if (first !== 0x1f || second !== 0x8b) return bytes;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** De quoi chercher un décor à cette adresse, quand on le demande ; rien ne vient s'il manque, et la scène garde le sien. */
export function decorFinder(loader: Pick<GLTFLoader, 'parseAsync'>, url: string, plan: DecorPlan, renderer: WebGLRenderer): () => Promise<Decor | undefined> {
  return async () => {
    try {
      const { scene } = await loader.parseAsync(await unpacked(url), '');
      const decor = new Decor(scene, plan);
      develop(renderer, decor);
      return decor;
    } catch (error) {
      console.error(error);
      return undefined;
    }
  };
}
