import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { readPin } from './files.ts';
import { COPIES, copyHeader, copyTransport } from './transport.ts';

const vendor = fileURLToPath(new URL('../../vendor/shallowred', import.meta.url));

it('refait chaque copie sans changer le texte d’origine, et retire celles qui ne servent plus', () => {
  const directory = mkdtempSync(join(tmpdir(), 'transport-'));
  const ui = join(directory, 'ui');
  const destination = join(directory, 'copies');
  const pin = { repository: 'https://example.org/moteur', commit: 'a'.repeat(40) };
  for (const path of COPIES) {
    mkdirSync(dirname(join(ui, path)), { recursive: true });
    writeFileSync(join(ui, path), `texte de ${path}\n`);
  }
  mkdirSync(destination);
  writeFileSync(join(destination, 'ancienne.ts'), 'une copie retirée de la liste');

  copyTransport(ui, destination, pin);

  const origin = `// https://example.org/moteur/blob/${pin.commit}/ui`;
  const engine = readFileSync(join(destination, 'src/engine/Engine.ts'), 'utf8').split('\n');
  expect(engine.slice(0, 2)).toEqual(['// @ts-nocheck', `${origin}/src/engine/Engine.ts`]);
  expect(engine.slice(3)).toEqual(['texte de src/engine/Engine.ts', '']);
  const script = readFileSync(join(destination, 'pages/coi-sw.js'), 'utf8').split('\n');
  expect(script[0]).toBe(`${origin}/pages/coi-sw.js`);
  expect(script.slice(2)).toEqual(['texte de pages/coi-sw.js', '']);
  expect(existsSync(join(destination, 'ancienne.ts'))).toBe(false);
  rmSync(directory, { recursive: true });
});

it('nomme le commit épinglé en tête de chaque copie versionnée', () => {
  const pin = readPin();
  const files = readdirSync(vendor, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(vendor.length + 1));
  expect(files.sort()).toEqual([...COPIES].sort());
  for (const path of COPIES)
    expect(readFileSync(join(vendor, path), 'utf8').startsWith(copyHeader(pin, path)), path).toBe(true);
});
