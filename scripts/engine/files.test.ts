import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { ENGINE_FILES, engineProblems, readPin, writeManifest } from './files.ts';

const pin = { repository: 'https://example.org/moteur', commit: 'a'.repeat(40) };
let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'moteur-'));
  for (const name of ENGINE_FILES) writeFileSync(join(directory, name), `contenu de ${name}`);
});
afterEach(() => {
  rmSync(directory, { recursive: true });
});

it('épingle un commit entier du dépôt du moteur', () => {
  const { repository, commit } = readPin();
  expect(repository).toBe('https://github.com/theodubus/chess');
  expect(commit).toMatch(/^[0-9a-f]{40}$/);
});

it('ne trouve rien à redire au moteur comparé, et dit d’où il vient', () => {
  writeManifest(directory, pin);
  expect(engineProblems(directory, pin)).toEqual([]);

  const manifest = JSON.parse(readFileSync(join(directory, 'modules.json'), 'utf8')) as object;
  expect(manifest).toMatchObject({
    ...pin,
    files: { 'shallowred.wasm': { bytes: 'contenu de shallowred.wasm'.length } },
  });
});

it('refuse un dossier sans moteur, ou un moteur qu’aucune comparaison n’atteste', () => {
  expect(engineProblems(join(directory, 'absent'), pin)).toHaveLength(1);
  expect(engineProblems(directory, pin)[0]).toContain('modules.json');
});

it('refuse un moteur construit à un autre commit', () => {
  writeManifest(directory, pin);
  const other = { ...pin, commit: 'b'.repeat(40) };
  expect(engineProblems(directory, other)[0]).toContain(other.commit);
});

it('nomme le fichier changé et celui qui manque', () => {
  writeManifest(directory, pin);
  writeFileSync(join(directory, 'shallowred.wasm'), 'un autre moteur');
  rmSync(join(directory, 'licences.txt'));
  expect(engineProblems(directory, pin)).toEqual([
    "shallowred.wasm n'est pas celui qui a été comparé au binaire",
    'licences.txt manque',
  ]);
});
