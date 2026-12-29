import { build } from 'vite';
import { expect, it } from 'vitest';

it('écrit dans la page construite le moment où elle l’a été', async () => {
  const before = new Date().toISOString();
  const built = await build({ logLevel: 'silent', build: { write: false } });
  if (Array.isArray(built) || !('output' in built)) throw new Error('construction inattendue');
  const page = built.output.find(({ fileName }) => fileName === 'index.html');
  const html = page?.type === 'asset' ? String(page.source) : '';
  const [, builtAt = ''] = /<meta name="built-at" content="([^"]*)">/.exec(html) ?? [];

  expect(builtAt >= before).toBe(true);
  expect(builtAt <= new Date().toISOString()).toBe(true);
});
