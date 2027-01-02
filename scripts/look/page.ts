// La page entière, telle qu'un visiteur la voit, au format d'un téléphone et d'un ordinateur.
// `npm run look:page -- --click '#pgn-open' --wait 0.5`. Le mode d'emploi est dans le skill `regarder-le-rendu`.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { type BrowserContextOptions, devices } from 'playwright-core';
import { launchChromium } from '../chromium.ts';
import { servePage } from './serve.ts';

const { values, tokens } = parseArgs({
  options: {
    out: { type: 'string', default: 'captures/page' },
    url: { type: 'string' },
    scale: { type: 'string', default: '1' },
    // Ce qu'on fait avant l'image, dans l'ordre où c'est écrit.
    click: { type: 'string', multiple: true },
    select: { type: 'string', multiple: true },
    wait: { type: 'string', multiple: true },
  },
  tokens: true,
});

const FORMATS: Record<string, BrowserContextOptions> = {
  telephone: devices['Pixel 7'],
  ordinateur: {
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: Number(values.scale),
  },
};

const server = values.url ? undefined : await servePage();
const browser = await launchChromium();
let errors = 0;
try {
  mkdirSync(dirname(values.out), { recursive: true });
  const capture = async ([name, options]: [string, BrowserContextOptions]) => {
    const page = await (await browser.newContext(options)).newPage();
    page.on('pageerror', (error) => {
      errors += 1;
      console.error(`${name} : ${error.message}`);
    });
    page.on('console', (message) => {
      // Chrome demande une icône d'onglet, que la page n'a pas.
      if (message.type() !== 'error' || message.location().url.endsWith('/favicon.ico')) return;
      errors += 1;
      console.error(`${name} : ${message.text()}`);
    });
    await page.goto(values.url ?? server?.url ?? '');
    // Le salon et ses joueurs se montrent ensemble, une fois chargés.
    await page.locator('#waiting').waitFor({ state: 'hidden', timeout: 120_000 });
    for (const token of tokens) {
      if (token.kind !== 'option') continue;
      if (token.name === 'click') await page.locator(token.value).click();
      if (token.name === 'select') {
        const [selector = '', value = ''] = token.value.split('=');
        await page.locator(selector).selectOption(value);
      }
      if (token.name === 'wait') {
        const seconds = Number(token.value);
        if (Number.isNaN(seconds)) await page.locator(token.value).waitFor({ timeout: 120_000 });
        else await page.waitForTimeout(seconds * 1000);
      }
    }
    // Deux images de l'écran : la scène se dessine à la première.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const path = `${values.out}-${name}.png`;
    await page.screenshot({ path });
    console.log(path);
  };
  await Promise.all(Object.entries(FORMATS).map(capture));
} finally {
  await browser.close();
  await server?.close();
}
process.exitCode = errors ? 1 : 0;
