import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Liens relatifs : la page marche à la racine comme dans un sous-dossier.
  base: './',
  // Le modèle du joueur, que son module embarque dans le code (`?inline`).
  assetsInclude: ['**/*.glb'],
  plugins: [
    {
      // La page construite dit de quand elle date : `src/ui/version.ts` la lit, et la
      // compare à celle qui est en ligne.
      name: 'built-at',
      apply: 'build',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { name: 'built-at', content: new Date().toISOString() }, injectTo: 'head' },
      ],
    },
  ],
  build: {
    // La minification retire du code la mention de licence de three.js, que sa
    // licence MIT exige dans toute copie : ce fichier la publie avec la page.
    // Sans point en tête, que l'envoi vers GitHub Pages écarterait.
    license: { fileName: 'licences.txt' },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
