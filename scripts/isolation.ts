import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Un script de `ui/pages/`, repris du moteur. */
function pageScript(name: string) {
  return readFileSync(new URL(`../vendor/shallowred/pages/${name}`, import.meta.url), 'utf8');
}

/**
 * Donne au script qui isole la page un nom de clé à elle. Il note dans l'onglet qu'il l'a
 * rechargée, pour ne pas boucler ; https://theodubus.github.io/chess/ a la même origine, donc les
 * mêmes notes : sous le même nom, la page ouverte après elle ne se rechargerait pas.
 */
export function withOwnReloadKey(script: string): string {
  const parts = script.split('shallowred.coi-reload');
  if (parts.length !== 2) throw new Error('scripts/isolation.ts : la clé de recharge du moteur a changé.');
  return parts.join('3d-chess.coi-reload');
}

/**
 * Isole la page construite. Un navigateur ne donne la mémoire partagée, donc les fils du moteur,
 * qu'à une page servie avec deux en-têtes que GitHub Pages ne laisse pas poser : un service worker
 * les ajoute, et la page se recharge une fois pour passer sous son contrôle.
 */
export function isolation(): Plugin {
  return {
    name: 'isolation',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'script', children: withOwnReloadKey(pageScript('register-coi-sw.js')), injectTo: 'head-prepend' },
    ],
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'coi-sw.js', source: pageScript('coi-sw.js') });
    },
  };
}
