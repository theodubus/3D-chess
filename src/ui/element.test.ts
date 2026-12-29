// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { elementOf } from './element';

it('trouve l’élément demandé, et refuse une page où il manque ou n’est pas ce qu’on croit', () => {
  document.body.innerHTML = '<button id="play"></button>';

  expect(elementOf('#play', HTMLButtonElement)).toBe(document.body.firstElementChild);
  expect(() => elementOf('#stop', HTMLButtonElement)).toThrow('la page n’a pas de #stop');
  expect(() => elementOf('#play', HTMLSelectElement)).toThrow('la page n’a pas de #play');
});
