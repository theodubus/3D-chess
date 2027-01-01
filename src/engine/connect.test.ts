import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  ThreadSlots,
  type WorkerInit,
} from '../../vendor/shallowred/src/engine/web/threads/threadRuntime';

/** Deux modules vides : l'un importe `env.memory`, partagée, de 53 à 16 384 pages ; l'autre, rien. */
const EMPTY = [0, 97, 115, 109, 1, 0, 0, 0];
const THREADS = [
  ...EMPTY, 2, 18, 1, 3, 101, 110, 118, 6, 109, 101, 109, 111, 114, 121, 2, 3, 53, 128, 128, 1,
];

let workers: FakeWorker[];
let handshake: string;
let pool: 'ready' | 'silent' | 'broken';

/** Un Worker qui répond comme celui du moteur, sans rien calculer. */
class FakeWorker extends EventTarget {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  readonly messages: unknown[] = [];
  readonly file: string;
  terminated = false;
  /** Combien d'erreurs sont venues jusqu'à la copie, après les écouteurs déjà posés. */
  passedOn = 0;

  constructor(url: URL, options: { type: string }) {
    super();
    this.file = `${options.type} ${url.pathname.split('/').at(-1) ?? ''}`;
    workers.push(this);
  }

  /** Comme dans un navigateur : à son tour, après les écouteurs déjà posés. */
  set onerror(listener: (event: Event) => void) {
    this.addEventListener('error', (event) => {
      this.passedOn += 1;
      listener(event);
    });
  }

  postMessage(message: WorkerInit | { module: unknown } | { line: string }) {
    this.messages.push(message);
    if (!('role' in message)) return;
    if (message.role === 'pool' && pool !== 'ready') {
      if (pool === 'broken') queueMicrotask(() => { this.crash('introuvable'); });
      return;
    }
    if (message.role === 'pool') new ThreadSlots(message.slots).ready(message.slot);
    const data = message.role === 'pool' ? { kind: 'ready' } : { kind: 'line', line: handshake };
    queueMicrotask(() => this.onmessage?.({ data }));
  }

  terminate() {
    this.terminated = true;
  }

  crash(message: string) {
    this.dispatchEvent(Object.assign(new Event('error'), { message }));
  }
}

const respond = (url: string) =>
  Promise.resolve(new Response(new Uint8Array(url.includes('threads') ? THREADS : EMPTY)));
const fetched = vi.fn<(url: string, options: RequestInit) => Promise<Response>>();
const warned = vi.fn();

/** Une page neuve : rien n'y est encore téléchargé, ni aucune voie écartée. */
async function openPage() {
  vi.resetModules();
  return (await import('./connect')).connectEngine;
}

beforeEach(() => {
  workers = [];
  handshake = 'uciok';
  pool = 'ready';
  fetched.mockReset().mockImplementation(respond);
  vi.spyOn(console, 'warn').mockImplementation(warned.mockReset());
  vi.stubGlobal('fetch', fetched);
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('crossOriginIsolated', true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('ne télécharge le moteur à fils qu’à la première connexion, et une seule fois', async () => {
  const connectEngine = await openPage();
  expect(fetched).not.toHaveBeenCalled();

  const failed = vi.fn();
  const [first, second] = await Promise.all([connectEngine(failed), connectEngine(failed)]);
  expect([first.route, second.route]).toEqual(['threads', 'threads']);
  // Demandé au serveur même si le navigateur en garde un : il est peut-être d'avant la page.
  expect(fetched.mock.calls).toEqual([['engine/shallowred-threads.wasm', { cache: 'no-cache' }]]);
  expect(new Set(workers.map(({ file }) => file))).toEqual(new Set(['module threadWorker.ts']));

  workers[0]?.crash('plus de mémoire');
  expect(failed.mock.calls).toEqual([['plus de mémoire']]);
  expect(workers[0]?.passedOn).toBe(1);
  expect(warned).not.toHaveBeenCalled();
});

it('prend le moteur à un fil quand la page n’est pas isolée', async () => {
  vi.stubGlobal('crossOriginIsolated', false);
  const connectEngine = await openPage();
  const failed = vi.fn();
  const { engine, route } = await connectEngine(failed);

  expect(route).toBe('single');
  expect(fetched.mock.calls).toEqual([['engine/shallowred-simd.wasm', { cache: 'no-cache' }]]);
  engine.send('uci');
  expect(workers).toHaveLength(1);
  expect(workers[0]?.file).toBe('module worker.ts');
  // Le Worker reçoit le module avant toute commande.
  expect(workers[0]?.messages).toEqual([{ module: expect.any(WebAssembly.Module) as unknown }, { line: 'uci' }]);

  workers[0]?.crash('arrêt');
  expect(failed.mock.calls).toEqual([['arrêt']]);
});

it('prend le moteur à un fil sans mémoire partagée', async () => {
  const connectEngine = await openPage();
  vi.stubGlobal('SharedArrayBuffer', undefined);
  expect((await connectEngine(vi.fn())).route).toBe('single');
  expect(warned).not.toHaveBeenCalled();
});

it('prend le module ordinaire quand le navigateur ne connaît pas le SIMD', async () => {
  const validate = vi.spyOn(WebAssembly, 'validate').mockReturnValue(false);
  const connectEngine = await openPage();
  expect((await connectEngine(vi.fn())).route).toBe('single');
  expect(fetched.mock.calls.map(([url]) => url)).toEqual(['engine/shallowred.wasm']);

  // Le module d'épreuve est valide : un refus vient bien du navigateur.
  const probe = validate.mock.calls[0]?.[0] as BufferSource;
  validate.mockRestore();
  expect(WebAssembly.validate(probe)).toBe(true);
});

it('retombe sur un fil quand la voie à fils échoue, sans la retenter', async () => {
  const connectEngine = await openPage();
  vi.useFakeTimers();
  // Le moteur se tait : sa poignée de main n'arrive jamais.
  handshake = 'info string';
  const connecting = connectEngine(vi.fn());
  await vi.waitFor(() => {
    expect(workers).toHaveLength(3);
  });
  vi.runAllTimers();
  vi.useRealTimers();

  expect((await connecting).route).toBe('single');
  expect(warned).toHaveBeenCalledWith('Moteur à plusieurs fils indisponible :', expect.any(Error));
  expect(workers.map(({ terminated }) => terminated)).toEqual([true, true, true, false]);

  expect((await connectEngine(vi.fn())).route).toBe('single');
  expect(workers).toHaveLength(5);
  expect(fetched.mock.calls.map(([url]) => url)).toEqual([
    'engine/shallowred-threads.wasm',
    'engine/shallowred-simd.wasm',
  ]);
});

it('retombe sur un fil quand un fil du moteur ne se charge pas', async () => {
  const connectEngine = await openPage();
  pool = 'broken';
  const failed = vi.fn();
  expect((await connectEngine(failed)).route).toBe('single');
  expect(warned.mock.calls).toEqual([
    ['Moteur à plusieurs fils indisponible :', new Error('Un fil du moteur n’a pas démarré.')],
  ]);
  expect(workers.map(({ terminated }) => terminated)).toEqual([true, true, false]);
  // Jugée ici, et ici seulement : la copie n'en sait rien.
  expect(workers.map(({ passedOn }) => passedOn)).toEqual([0, 0, 0]);
  expect(failed).not.toHaveBeenCalled();
});

it('retombe sur un fil quand un fil du moteur se tait quinze secondes', async () => {
  const connectEngine = await openPage();
  vi.useFakeTimers();
  pool = 'silent';
  const connecting = connectEngine(vi.fn());
  await vi.waitFor(() => {
    expect(workers).toHaveLength(2);
  });
  await vi.advanceTimersByTimeAsync(14_000);
  expect(workers.map(({ terminated }) => terminated)).toEqual([false, false]);
  await vi.advanceTimersByTimeAsync(1000);
  // Rien ne se réveille après coup : un rejet que personne n'attend ferait échouer ce test.
  await vi.advanceTimersByTimeAsync(3_600_000);

  expect((await connecting).route).toBe('single');
  expect(warned.mock.calls).toEqual([
    ['Moteur à plusieurs fils indisponible :', new Error('Le moteur à plusieurs fils ne répond pas.')],
  ]);
  expect(workers.map(({ terminated }) => terminated)).toEqual([true, true, false]);
});

it('n’arrête pas un moteur à fils qui a démarré à temps', async () => {
  const connectEngine = await openPage();
  vi.useFakeTimers();
  const failed = vi.fn();
  const connecting = connectEngine(failed);
  await vi.waitFor(() => {
    expect(workers).toHaveLength(3);
  });
  await connecting;
  await vi.advanceTimersByTimeAsync(3_600_000);
  expect(workers.map(({ terminated }) => terminated)).toEqual([false, false, false]);
  expect(failed).not.toHaveBeenCalled();
});

it('dit qu’un module manque, et le redemande à la connexion suivante', async () => {
  vi.stubGlobal('crossOriginIsolated', false);
  const connectEngine = await openPage();
  fetched.mockResolvedValueOnce(new Response(null, { status: 404 }));
  await expect(connectEngine(vi.fn())).rejects.toThrow('Le moteur n’a pas pu être téléchargé (404).');
  expect((await connectEngine(vi.fn())).route).toBe('single');
  expect(fetched).toHaveBeenCalledTimes(2);
});

it('compte ce qui arrive du module, pour celle des connexions qui l’attend en dernier', async () => {
  const connectEngine = await openPage();
  let send: ReadableStreamDefaultController<Uint8Array> | undefined;
  const body = new ReadableStream<Uint8Array>({ start: (controller) => { send = controller; } });
  fetched.mockResolvedValueOnce(new Response(body));
  const [gone, waiting] = [vi.fn(), vi.fn()];
  const first = connectEngine(vi.fn(), gone);
  send?.enqueue(new Uint8Array(THREADS.slice(0, 5)));
  await vi.waitFor(() => {
    expect(gone.mock.calls).toEqual([['shallowred-threads', 5]]);
  });

  const second = connectEngine(vi.fn(), waiting);
  send?.enqueue(new Uint8Array(THREADS.slice(5)));
  send?.close();
  expect((await Promise.all([first, second])).map(({ route }) => route)).toEqual(['threads', 'threads']);
  expect(waiting.mock.calls).toEqual([['shallowred-threads', THREADS.length]]);
  expect(gone).toHaveBeenCalledOnce();
});

it('dit en français qu’un téléchargement échoue, même en route, ou n’apporte rien', async () => {
  vi.stubGlobal('crossOriginIsolated', false);
  const connectEngine = await openPage();
  const cut = new ReadableStream({ start: (controller) => { controller.error(new TypeError('network error')); } });
  const message = 'Le téléchargement du moteur a échoué. Vérifiez la connexion, puis réessayez.';
  fetched.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(new Response(cut));
  await expect(connectEngine(vi.fn())).rejects.toMatchObject({ message, cause: { message: 'Failed to fetch' } });
  await expect(connectEngine(vi.fn())).rejects.toMatchObject({ message, cause: { message: 'network error' } });
  fetched.mockResolvedValueOnce(new Response(null, { status: 204 }));
  await expect(connectEngine(vi.fn())).rejects.toThrow('Le moteur n’a pas pu être téléchargé (204).');
  expect((await connectEngine(vi.fn())).route).toBe('single');
});
