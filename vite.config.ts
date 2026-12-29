import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Liens relatifs : la page marche à la racine comme dans un sous-dossier.
  base: './',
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
