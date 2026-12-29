import type { Pin } from './files.ts';

/** Du code tiers compilé dans les modules, et les textes de licence livrés avec lui. */
export interface Embedded {
  name: string;
  version: string;
  license: string;
  authors: string[];
  repository: string;
  texts: string[];
}

/**
 * Les mentions que les licences du code embarqué exigent dans toute copie, et où trouver la
 * source du moteur, que l'AGPL doit à qui le reçoit.
 */
export function licencesText(pin: Pin, embedded: Embedded[]): string {
  const engine = [
    'ShallowRed, compilé en WebAssembly sans modification',
    'Licence : AGPL-3.0-or-later',
    `Source : ${pin.repository}/tree/${pin.commit}`,
    '',
    'Ses modules embarquent le code qui suit.',
  ].join('\n');
  const parts = embedded.map(({ name, version, license, authors, repository, texts }) =>
    [
      `${name} ${version}`,
      `Licence : ${license}`,
      ...(authors.length ? [`Auteurs : ${authors.join(', ')}`] : []),
      `Source : ${repository}`,
      ...texts.map((text) => `\n${text.trim()}`),
    ].join('\n'),
  );
  return `${[engine, ...parts].join(`\n\n${'-'.repeat(80)}\n\n`)}\n`;
}
