// La planche d'un demi-coup : ses images, à pas fixe, côte à côte dans un seul fichier.
// `npm run look:sheet -- --game 4 --ply 9`. Le mode d'emploi est dans le skill `regarder-le-rendu`.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { launchChromium } from '../chromium.ts';
import { servePage } from './serve.ts';

const NUMBERS = [
  'game', 'ply', 'tiles', 'columns', 'width', 'height',
  'azimuth', 'elevation', 'radius', 'x', 'z', 'before', 'after',
] as const;
const { values } = parseArgs({
  options: {
    ...Object.fromEntries(NUMBERS.map((name) => [name, { type: 'string' as const }])),
    view: { type: 'string' },
    clock: { type: 'string' },
    alone: { type: 'boolean' },
    plain: { type: 'boolean' },
    played: { type: 'boolean' },
    pgn: { type: 'string' },
    out: { type: 'string', default: 'captures/planche.png' },
  },
});
const { out, ...asked } = values as { out: string } & Record<string, string>;
if (asked.pgn) asked.pgn = readFileSync(asked.pgn, 'utf8');

const server = await servePage();
const browser = await launchChromium();
try {
  const page = await browser.newPage();
  const failed = new Promise<never>((_, reject) => {
    page.on('pageerror', reject);
  });
  // L'erreur peut venir avant qu'on l'attende.
  failed.catch(() => undefined);
  await page.goto(`${server.url}scripts/look/sheet.html?${new URLSearchParams(asked).toString()}`);
  const sheet = page.locator('#sheet[data-ready]');
  await Promise.race([sheet.waitFor({ timeout: 120_000 }), failed]);
  mkdirSync(dirname(out), { recursive: true });
  await sheet.screenshot({ path: out });
  console.log(`${out} : ${(await sheet.getAttribute('data-ready')) ?? ''}`);
} finally {
  await browser.close();
  await server.close();
}
