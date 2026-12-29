import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

/** Sert le projet tel qu'il est dans l'arbre, sans le construire, sur un port libre. */
export async function servePage(): Promise<{ url: string; close: () => Promise<void> }> {
  const server = await createServer({
    root: fileURLToPath(new URL('../..', import.meta.url)),
    logLevel: 'error',
    // Un fichier enregistré pendant une capture ne recharge pas la page.
    server: { port: 0, host: '127.0.0.1', hmr: false, watch: null },
  });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error('le serveur de la page n’a pas d’adresse');
  return { url, close: () => server.close() };
}
