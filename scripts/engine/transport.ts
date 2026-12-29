import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Pin } from './files.ts';

/** Ce qu'on reprend du dossier `ui/` du moteur : la session UCI, les deux transports, l'isolation. */
export const COPIES = [
  'src/GameClock.ts',
  'src/engine/Engine.ts',
  'src/engine/FakeEngine.ts',
  'src/engine/UciSession.ts',
  'src/engine/UciSession.test.ts',
  'src/engine/analysis.ts',
  'src/engine/analysis.test.ts',
  'src/engine/options.ts',
  'src/engine/ponder.test.ts',
  'src/engine/web/wasi.ts',
  'src/engine/web/wasi.test.ts',
  'src/engine/web/webEngine.ts',
  'src/engine/web/webEngine.test.ts',
  'src/engine/web/worker.ts',
  'src/engine/web/threads/sharedInput.ts',
  'src/engine/web/threads/threadRuntime.ts',
  'src/engine/web/threads/threadWorker.ts',
  'src/engine/web/threads/threadedEngine.ts',
  'src/engine/web/threads/threadedWasi.ts',
  'src/engine/web/threads/threads.test.ts',
  'src/engine/web/threads/wasmMemory.ts',
  'pages/coi-sw.js',
  'pages/register-coi-sw.js',
];

/** Ce qui précède le texte d'origine dans une copie. */
export function copyHeader(pin: Pin, path: string): string {
  return [
    // Les règles de types d'ici sont plus strictes que celles du moteur, et la copie ne change pas.
    ...(path.endsWith('.ts') ? ['// @ts-nocheck'] : []),
    `// ${pin.repository}/blob/${pin.commit}/ui/${path}`,
    '// Copié sans changement par `npm run engine`, sous licence AGPL-3.0-or-later : ne pas modifier ici.',
    '',
  ].join('\n');
}

/** Refait toutes les copies depuis `ui`, le dossier du même nom du moteur au commit épinglé. */
export function copyTransport(ui: string, destination: string, pin: Pin): void {
  rmSync(destination, { recursive: true, force: true });
  for (const path of COPIES) {
    const copy = join(destination, path);
    mkdirSync(dirname(copy), { recursive: true });
    writeFileSync(copy, copyHeader(pin, path) + readFileSync(join(ui, path), 'utf8'));
  }
}
