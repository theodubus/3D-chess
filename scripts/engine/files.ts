import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Le commit du moteur que ce projet publie : `pin.json` est le seul endroit qui le nomme. */
export interface Pin {
  repository: string;
  commit: string;
}

/** Ce que la page publie du moteur, à côté de ses fichiers : d'où il vient, et leur empreinte. */
export interface Manifest extends Pin {
  files: Record<string, { bytes: number; sha256: string }>;
}

/** Les trois modules, et les licences du code qu'ils embarquent. */
export const ENGINE_FILES = [
  'shallowred-threads.wasm',
  'shallowred-simd.wasm',
  'shallowred.wasm',
  'licences.txt',
];
const MANIFEST = 'modules.json';

export function readPin(): Pin {
  return JSON.parse(readFileSync(new URL('./pin.json', import.meta.url), 'utf8')) as Pin;
}

function describeFile(path: string) {
  const content = readFileSync(path);
  return { bytes: content.length, sha256: createHash('sha256').update(content).digest('hex') };
}

/**
 * Atteste que les fichiers de ce dossier viennent de ce commit, et que les modules répondent
 * comme le binaire : à n'écrire qu'une fois la comparaison passée.
 */
export function writeManifest(directory: string, pin: Pin): void {
  const files = Object.fromEntries(
    ENGINE_FILES.map((name) => [name, describeFile(join(directory, name))]),
  );
  const manifest: Manifest = { ...pin, files };
  writeFileSync(join(directory, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`);
}

/** Ce qui empêche de publier le moteur de ce dossier ; rien, s'il est celui qui a été comparé. */
export function engineProblems(directory: string, pin: Pin): string[] {
  let manifest: Manifest;
  try {
    manifest = JSON.parse(readFileSync(join(directory, MANIFEST), 'utf8')) as Manifest;
  } catch {
    return [`${MANIFEST} manque ou ne se lit pas : aucun moteur comparé au binaire`];
  }
  if (manifest.commit !== pin.commit || manifest.repository !== pin.repository)
    return [`le moteur vient de ${manifest.repository} à ${manifest.commit}, pas du commit épinglé ${pin.commit}`];

  return ENGINE_FILES.flatMap((name) => {
    try {
      return describeFile(join(directory, name)).sha256 === manifest.files[name]?.sha256
        ? []
        : [`${name} n'est pas celui qui a été comparé au binaire`];
    } catch {
      return [`${name} manque`];
    }
  });
}
