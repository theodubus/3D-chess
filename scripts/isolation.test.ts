import { build } from 'vite';
import { expect, it } from 'vitest';
import { withOwnReloadKey } from './isolation.ts';

it('isole la page construite, sous une clé que la page du moteur ne partage pas', async () => {
  const built = await build({ logLevel: 'silent', build: { write: false } });
  if (Array.isArray(built) || !('output' in built)) throw new Error('construction inattendue');
  const source = (name: string) => {
    const file = built.output.find(({ fileName }) => fileName === name);
    return file?.type === 'asset' ? String(file.source) : '';
  };

  const page = source('index.html');
  // Avant tout ce que la page charge : elle se recharge peut-être.
  const first = page.slice(page.indexOf('<head>'), page.indexOf('</script>'));
  expect(first.match(/<(script|link)/g)).toEqual(['<script']);
  expect(first).toContain('register("./coi-sw.js")');
  expect(first).toContain('"3d-chess.coi-reload"');
  expect(page).not.toContain('shallowred.coi-reload');
  expect(source('coi-sw.js')).toContain('Cross-Origin-Embedder-Policy');
});

it('refuse un script du moteur dont la clé a changé', () => {
  expect(withOwnReloadKey('sessionStorage.getItem("shallowred.coi-reload")')).toBe(
    'sessionStorage.getItem("3d-chess.coi-reload")',
  );
  expect(() => withOwnReloadKey('sessionStorage.getItem("autre")')).toThrow('la clé de recharge');
});
