// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import html from '../../index.html?raw';
import { elementOf } from './element';
import { Panel } from './panel';

const click = (selector: string) => {
  elementOf(selector, HTMLButtonElement).click();
};
const open = () =>
  (['pgn', 'live'] as const).filter((name) => !elementOf(`#${name}-panel`, HTMLElement).hidden);

beforeEach(() => {
  document.documentElement.innerHTML = html.replace(/<script[^]*<\/script>|<link[^>]*>/g, '');
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function connect(name: 'pgn' | 'live', first: string) {
  const toggled = vi.fn();
  return { panel: new Panel(name, elementOf(first, HTMLElement), toggled), toggled };
}

it('Panel n’en laisse qu’un ouvert, et prévient de chaque changement', () => {
  const pgn = connect('pgn', '#pgn-text');
  const live = connect('live', '#live-control');
  expect(open()).toEqual([]);
  click('#pgn-open');
  expect(open()).toEqual(['pgn']);
  expect([pgn.toggled.mock.calls.length, live.toggled.mock.calls.length]).toEqual([1, 0]);

  click('#live-open');
  expect(open()).toEqual(['live']);
  expect(elementOf('#pgn-open', HTMLElement).getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(elementOf('#live-control', HTMLElement));
  expect([pgn.toggled.mock.calls.length, live.toggled.mock.calls.length]).toEqual([2, 1]);

  live.panel.toggle(false);
  expect(open()).toEqual([]);
  expect(document.activeElement).toBe(elementOf('#live-open', HTMLElement));
  expect([pgn.toggled.mock.calls.length, live.toggled.mock.calls.length]).toEqual([2, 2]);
});

it('Panel laisse le clavier au bouton quand on ouvre au doigt', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)' }));
  connect('live', '#live-control');
  click('#live-open');
  expect(open()).toEqual(['live']);
  expect(document.activeElement).toBe(elementOf('#live-open', HTMLElement));
});
