import { existsSync } from 'node:fs';
import { type Browser, chromium } from 'playwright-core';

const INSTALLED = '/opt/pw-browsers/chromium';

/** Ouvre un navigateur déjà installé : celui d'une session cloud, sinon le Chrome de la machine. */
export function launchChromium(): Promise<Browser> {
  return chromium.launch({
    ...(existsSync(INSTALLED) ? { executablePath: INSTALLED } : { channel: 'chrome' }),
    // Sans carte graphique, Chrome ne dessine la scène que si on l'y autorise.
    args: ['--enable-unsafe-swiftshader'],
  });
}
