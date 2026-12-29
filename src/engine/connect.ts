// Adapté de `ui/src/engine/WebEngine.ts`, dans https://github.com/theodubus/chess, au commit que
// nomme `scripts/engine/pin.json`.
import type { Engine } from '../../vendor/shallowred/src/engine/Engine';
import {
  startThreadedEngine,
  type ThreadWorker,
} from '../../vendor/shallowred/src/engine/web/threads/threadedEngine';
import { importedMemoryLimits } from '../../vendor/shallowred/src/engine/web/threads/wasmMemory';
import { createWebEngine } from '../../vendor/shallowred/src/engine/web/webEngine';

export interface Connection {
  engine: Engine;
  /** `threads` : le moteur entier, à plusieurs fils. `single` : le repli, qui marche partout. */
  route: 'threads' | 'single';
}

/** Le plus petit module qui emploie une instruction SIMD : qui ne la connaît pas le refuse. */
const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15,
  253, 98, 11,
]);
const hasSimd = () => WebAssembly.validate(SIMD_PROBE);

async function download(name: string) {
  // GitHub Pages dit de garder un fichier dix minutes : sans cette question au serveur, une page
  // neuve pourrait parler à l'ancien moteur.
  const response = await fetch(`engine/${name}.wasm`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Le moteur n’a pas pu être téléchargé (${String(response.status)}).`);
  return response.arrayBuffer();
}

/** Ne charge qu'une fois par page ; un échec laisse réessayer. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let loaded: Promise<T> | undefined;
  return () =>
    (loaded ??= load().catch((error: unknown) => {
      loaded = undefined;
      throw error;
    }));
}

const loadThreads = once(async () => {
  const bytes = await download('shallowred-threads');
  return {
    module: await WebAssembly.compile(bytes),
    memory: importedMemoryLimits(new Uint8Array(bytes)),
  };
});
// Les deux cherchent la même chose ; avec le SIMD, environ deux fois plus vite.
const loadSingle = once(async () =>
  WebAssembly.compile(await download(hasSimd() ? 'shallowred-simd' : 'shallowred')),
);

function threadWorker() {
  return new Worker(
    new URL('../../vendor/shallowred/src/engine/web/threads/threadWorker.ts', import.meta.url),
    { type: 'module' },
  ) as unknown as ThreadWorker;
}

function singleWorker(module: WebAssembly.Module) {
  const worker = new Worker(
    new URL('../../vendor/shallowred/src/engine/web/worker.ts', import.meta.url),
    { type: 'module' },
  );
  worker.postMessage({ module });
  return worker;
}

let threadsFailed = false;

/**
 * Démarre un moteur, par la meilleure voie que ce navigateur permet : ses fils demandent une page
 * isolée (`scripts/isolation.ts`), la mémoire partagée qu'elle donne, et le SIMD. Les modules ne se
 * téléchargent qu'ici, à la première connexion. `onFailure` : le moteur s'est arrêté ensuite.
 */
export async function connectEngine(onFailure: (message: string) => void): Promise<Connection> {
  const isolated = globalThis.crossOriginIsolated && typeof SharedArrayBuffer === 'function';
  if (isolated && hasSimd() && !threadsFailed) {
    try {
      const options = { ...(await loadThreads()), createWorker: threadWorker, onFailure };
      return { engine: await startThreadedEngine(options), route: 'threads' };
    } catch (error) {
      // Mieux vaut un moteur à un seul fil qu'aucun, et ne pas attendre un second échec.
      console.warn('Moteur à plusieurs fils indisponible :', error);
      threadsFailed = true;
    }
  }
  const module = await loadSingle();
  return { engine: createWebEngine(() => singleWorker(module), onFailure), route: 'single' };
}
