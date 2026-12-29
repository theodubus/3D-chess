import { expect, it } from 'vitest';
import { licencesText } from './licences.ts';

it('dit où est la source du moteur, et donne les licences du code qu’il embarque', () => {
  const text = licencesText({ repository: 'https://example.org/moteur', commit: 'abc' }, [
    {
      name: 'avec-texte',
      version: '1.2.3',
      license: 'MIT',
      authors: ['Ada', 'Grace'],
      repository: 'https://example.org/a',
      texts: ['Copyright Ada\n'],
    },
    {
      name: 'sans-texte',
      version: '0.1.0',
      license: 'GPL-3.0-or-later',
      authors: [],
      repository: 'https://example.org/b',
      texts: [],
    },
  ]);

  expect(text).toContain('https://example.org/moteur/tree/abc');
  expect(text).toContain('avec-texte 1.2.3\nLicence : MIT\nAuteurs : Ada, Grace\nSource : https://example.org/a\n\nCopyright Ada');
  expect(text).toContain('sans-texte 0.1.0\nLicence : GPL-3.0-or-later\nSource : https://example.org/b');
});
