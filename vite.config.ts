import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Liens relatifs : la page marche à la racine comme dans un sous-dossier.
  base: './',
  test: {
    include: ['src/**/*.test.ts'],
  },
});
