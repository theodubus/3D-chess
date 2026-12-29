// Un Worker du moteur à fils, dans Node : le pendant de `threadWorker.ts`, celui du navigateur.
import { parentPort } from 'node:worker_threads';
import { runWorker, type WorkerInit } from '../../vendor/shallowred/src/engine/web/threads/threadRuntime.ts';

parentPort?.once('message', (init: WorkerInit) => {
  runWorker(init, (signal) => parentPort?.postMessage(signal));
});
