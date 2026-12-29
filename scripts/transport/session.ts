// Le vrai moteur répond-il à la session copiée, à plusieurs fils comme à un seul ?
// `npm run check:transport`, après `npm run engine`.
import { readFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { Chess } from 'chess.js';
import { afterEach, expect, it, vi } from 'vitest';
import type { Engine } from '../../vendor/shallowred/src/engine/Engine';
import { UciSession, type SessionSnapshot } from '../../vendor/shallowred/src/engine/UciSession';
import {
  startThreadedEngine,
  type ThreadWorker,
} from '../../vendor/shallowred/src/engine/web/threads/threadedEngine';
import type { WorkerSignal } from '../../vendor/shallowred/src/engine/web/threads/threadRuntime';
import { importedMemoryLimits } from '../../vendor/shallowred/src/engine/web/threads/wasmMemory';
import { createWebEngine, type WorkerLike } from '../../vendor/shallowred/src/engine/web/webEngine';

const read = (name: string) => readFileSync(new URL(`../../public/engine/${name}.wasm`, import.meta.url));
const failed = vi.fn();

/** Un Worker de Node, sous l'interface de celui d'une page. */
function nodeWorker(): ThreadWorker {
  const worker = new Worker(new URL('./thread-worker.ts', import.meta.url));
  const handle: ThreadWorker = {
    onmessage: null,
    onerror: null,
    postMessage: (message) => {
      worker.postMessage(message);
    },
    terminate: () => worker.terminate(),
  };
  worker.on('message', (data: WorkerSignal) => handle.onmessage?.({ data }));
  worker.on('error', (error: Error) => handle.onerror?.({ message: error.message }));
  return handle;
}

async function threadedEngine() {
  const bytes = read('shallowred-threads');
  return startThreadedEngine({
    module: await WebAssembly.compile(bytes),
    memory: importedMemoryLimits(bytes),
    createWorker: nodeWorker,
    onFailure: failed,
  });
}

/** Le Worker du repli, `worker.ts` lui-même, sur ce fil : il ne lui faut que ses deux messages. */
async function singleEngine(name: string) {
  const page = { onmessage: null } as Pick<WorkerLike, 'onmessage'>;
  const scope = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    postMessage: (data: unknown) => {
      setImmediate(() => page.onmessage?.({ data } as MessageEvent));
    },
    close: vi.fn(),
  };
  vi.stubGlobal('self', scope);
  vi.resetModules();
  await import('../../vendor/shallowred/src/engine/web/worker');
  const worker = Object.assign(page, {
    onerror: null,
    postMessage: (data: unknown) => {
      setImmediate(() => scope.onmessage?.({ data }));
    },
    terminate: vi.fn(),
  });
  worker.postMessage({ module: await WebAssembly.compile(read(name)) });
  return createWebEngine(() => worker, failed);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each<[string, number, () => Promise<Engine>]>([
  ['shallowred-threads', 2, threadedEngine],
  ['shallowred-simd', 1, () => singleEngine('shallowred-simd')],
  ['shallowred', 1, () => singleEngine('shallowred')],
])('%s répond à la session, avec %i fil(s)', async (_, threads, start) => {
  let now: SessionSnapshot | undefined;
  const session = new UciSession(
    await start(),
    (snapshot) => {
      now = snapshot;
    },
    5000,
    { ponder: false, threads },
  );
  session.start();
  await vi.waitFor(() => {
    expect(now?.state).toBe('ready');
  }, 5000);
  expect(now?.name).toMatch(/^ShallowRed/);

  const game = new Chess();
  game.move('e4');
  const move = await session.search('position startpos moves e2e4', 300, 'b');
  expect(game.moves({ verbose: true }).map(({ lan }) => lan)).toContain(move);

  expect(() => game.move('e2e5')).toThrow();
  await expect(session.search('position startpos moves e2e4 e2e5', 300)).rejects.toThrow('a refusé la position');
  expect(now?.state).toBe('error');
  expect(failed).not.toHaveBeenCalled();
});
