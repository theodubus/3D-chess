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

export type ModuleName = 'shallowred-threads' | 'shallowred-simd' | 'shallowred';

/** Reçoit le nom du module qui se télécharge, et combien d'octets en sont arrivés, décompressés. */
export type OnDownload = (name: ModuleName, received: number) => void;

// À qui s'est connecté en dernier : deux connexions attendent le même téléchargement.
let onDownload: OnDownload = () => undefined;

/** Compte les octets qui passent. */
function counter(name: ModuleName) {
  let received = 0;
  return new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, controller) {
      received += chunk.length;
      onDownload(name, received);
      controller.enqueue(chunk);
    },
  });
}

async function download(name: ModuleName) {
  let status: number;
  try {
    // GitHub Pages dit de garder un fichier dix minutes : sans cette question au serveur, une page
    // neuve pourrait parler à l'ancien moteur.
    const response = await fetch(`engine/${name}.wasm`, { cache: 'no-cache' });
    status = response.status;
    if (response.ok && response.body)
      return await new Response(response.body.pipeThrough(counter(name))).arrayBuffer();
  } catch (cause) {
    throw new Error('Le téléchargement du moteur a échoué. Vérifiez la connexion, puis réessayez.', { cause });
  }
  throw new Error(`Le moteur n’a pas pu être téléchargé (${String(status)}).`);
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

/** Le temps laissé au moteur à fils pour démarrer, une fois téléchargé, en millisecondes. */
const START_LIMIT = 15_000;
/** Le plus long délai que connaisse un navigateur, trois semaines et demie : autant dire jamais. */
const NEVER = 2_147_483_647;

/**
 * Démarre le moteur à fils, ou échoue en arrêtant ses Workers. La copie, elle, attend sans fin un
 * Worker qui ne démarre pas, et laisse perdre son erreur comme son propre délai : tant que le moteur
 * n'a pas répondu, les deux se jugent donc ici, sans qu'elle en sache rien.
 */
async function startThreads(onFailure: (message: string) => void): Promise<Engine> {
  const loaded = await loadThreads();
  return new Promise((resolve, reject) => {
    const workers: Worker[] = [];
    let started = false;
    const giveUp = (error: Error) => {
      for (const worker of workers) worker.terminate();
      reject(error);
    };
    const limit = setTimeout(() => {
      giveUp(new Error('Le moteur à plusieurs fils ne répond pas.'));
    }, START_LIMIT);
    const createWorker = () => {
      const worker = new Worker(
        new URL('../../vendor/shallowred/src/engine/web/threads/threadWorker.ts', import.meta.url),
        { type: 'module' },
      );
      workers.push(worker);
      // Posé avant celui de la copie, cet écouteur passe le premier.
      worker.addEventListener('error', (event) => {
        if (started) return;
        event.stopImmediatePropagation();
        giveUp(new Error('Un fil du moteur n’a pas démarré.'));
      });
      return worker as unknown as ThreadWorker;
    };
    startThreadedEngine({ ...loaded, createWorker, onFailure, timeoutMs: NEVER }).then((engine) => {
      started = true;
      clearTimeout(limit);
      resolve(engine);
    }, giveUp);
  });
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
export async function connectEngine(
  onFailure: (message: string) => void,
  progress: OnDownload = () => undefined,
): Promise<Connection> {
  onDownload = progress;
  const isolated = globalThis.crossOriginIsolated && typeof SharedArrayBuffer === 'function';
  if (isolated && hasSimd() && !threadsFailed) {
    try {
      return { engine: await startThreads(onFailure), route: 'threads' };
    } catch (error) {
      // Mieux vaut un moteur à un seul fil qu'aucun, et ne pas attendre un second échec.
      console.warn('Moteur à plusieurs fils indisponible :', error);
      threadsFailed = true;
    }
  }
  const module = await loadSingle();
  return { engine: createWebEngine(() => singleWorker(module), onFailure), route: 'single' };
}
