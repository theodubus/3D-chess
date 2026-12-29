import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
};

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** Ce que le serveur répond ; rien, et c'est une erreur 404. */
export type Body = string | Buffer | undefined;

export interface Site {
  /** L'adresse de la page. */
  home: string;
  origin: string;
  /** Le fichier construit pour chaque entrée ajoutée, par son nom sans extension. */
  scripts: Map<string, string>;
  close: () => void;
}

/**
 * Construit la page, et la sert comme GitHub Pages : sous `/3D-chess/`, sans en-têtes COOP ni COEP,
 * à garder dix minutes. `entries` s'y ajoutent, sans être jamais publiées ; `alter` change une réponse.
 */
export async function serveSite(
  entries: string[] = [],
  alter: (url: string, body: Body) => Body = (_, body) => body,
): Promise<Site> {
  const folder = mkdtempSync(join(tmpdir(), '3d-chess-'));
  const built = await build({
    root: ROOT,
    logLevel: 'error',
    build: {
      outDir: folder,
      chunkSizeWarningLimit: 1000,
      rolldownOptions: { input: [join(ROOT, 'index.html'), ...entries] },
    },
  });
  assert.ok('output' in built);
  const scripts = new Map<string, string>();
  for (const file of built.output) if (file.type === 'chunk') scripts.set(file.name, file.fileName);

  const read = (url: string) => {
    if (!url.startsWith('/3D-chess/')) return undefined;
    const file = join(folder, url.slice('/3D-chess/'.length) || 'index.html');
    return existsSync(file) ? readFileSync(file) : undefined;
  };
  const server = createServer((request, response) => {
    const url = request.url ?? '';
    const type = TYPES[extname(url) || '.html'] ?? 'text/plain; charset=utf-8';
    const body = alter(url, read(url));
    response.writeHead(body ? 200 : 404, { 'content-type': type, 'cache-control': 'max-age=600' }).end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  return {
    home: `${origin}/3D-chess/`,
    origin,
    scripts,
    close: () => {
      server.close();
      rmSync(folder, { recursive: true });
    },
  };
}
