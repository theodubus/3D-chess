import { appendFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { isolation } from './scripts/isolation.ts';

export default defineConfig({
  // Liens relatifs : la page marche à la racine comme dans un sous-dossier.
  base: './',
  plugins: [
    isolation(),
    {
      // La page construite dit de quand elle date : `src/ui/version.ts` la lit, et la
      // compare à celle qui est en ligne.
      name: 'built-at',
      apply: 'build',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { name: 'built-at', content: new Date().toISOString() }, injectTo: 'head' },
      ],
    },
    {
      // Ce que la page embarque et qui n'est pas du code se dit au même endroit que ses licences.
      name: 'assets-credits',
      apply: 'build',
      enforce: 'post',
      writeBundle: ({ dir = 'dist' }) => {
        appendFileSync(resolve(dir, 'licences.txt'), `\n${readFileSync(new URL('ASSETS.md', import.meta.url), 'utf8')}`);
      },
    },
  ],
  // En développement, le serveur isole la page lui-même.
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  build: {
    // La minification retire du code la mention de licence de three.js, que sa
    // licence MIT exige dans toute copie : ce fichier la publie avec la page.
    // Sans point en tête, que l'envoi vers GitHub Pages écarterait.
    license: { fileName: 'licences.txt' },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'vendor/**/*.test.ts'],
  },
});
