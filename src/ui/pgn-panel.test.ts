// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import html from '../../index.html?raw';
import { EXAMPLES } from '../game/examples';
import { readPgn } from '../game/pgn';
import { elementOf } from './element';
import { type OnGame, connectPgnPanel } from './pgn-panel';

const click = (selector: string) => {
  elementOf(selector, HTMLButtonElement).click();
};
const panel = () => elementOf('#pgn-panel', HTMLElement);
const problem = () => elementOf('#pgn-error', HTMLElement);
const write = (pgn: string) => {
  elementOf('#pgn-text', HTMLTextAreaElement).value = pgn;
  click('#pgn-read');
};
/** Choisit ces fichiers ; le navigateur seul peut remplir le vrai champ. */
const choose = (...files: File[]) => {
  const input = elementOf('#pgn-file', HTMLInputElement);
  vi.spyOn(input, 'files', 'get').mockReturnValue(files as unknown as FileList);
  input.dispatchEvent(new Event('change'));
};

let onGame: ReturnType<typeof vi.fn<OnGame>>;

beforeEach(() => {
  document.documentElement.innerHTML = html.replace(/<script[^]*<\/script>|<link[^>]*>/g, '');
  onGame = vi.fn<OnGame>();
  connectPgnPanel(onGame);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('connectPgnPanel', () => {
  it('propose les parties en exemple, et rend celle qu’on choisit', () => {
    const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('#examples button')];
    expect(buttons().map((button) => button.textContent)).toEqual(
      EXAMPLES.map(({ name, about }) => name + about),
    );
    expect(buttons()[2]?.querySelector('small')?.textContent).toBe('Morphy – Brunswick et Isouard, 1858');

    for (const [index, { pgn }] of EXAMPLES.entries()) {
      click('#pgn-open');
      buttons()[index]?.click();
      expect(onGame).toHaveBeenLastCalledWith(readPgn(pgn), false);
      expect(panel().hidden).toBe(true);
    }
    expect(onGame).toHaveBeenCalledTimes(EXAMPLES.length);
  });

  it('n’ouvre pas le clavier d’un téléphone, qui couvrirait les exemples', () => {
    const matchMedia = vi.fn((query: string) => ({ matches: query === '(pointer: coarse)' }));
    vi.stubGlobal('matchMedia', matchMedia);
    click('#pgn-open');

    expect(panel().hidden).toBe(false);
    expect(document.activeElement).not.toBe(elementOf('#pgn-text', HTMLTextAreaElement));
  });

  it('ouvre et ferme le volet, le dit aux lecteurs d’écran, et y mène le clavier', () => {
    const opener = elementOf('#pgn-open', HTMLButtonElement);
    expect(panel().hidden).toBe(true);
    click('#pgn-open');
    expect(panel().hidden).toBe(false);
    expect(opener.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(elementOf('#pgn-text', HTMLTextAreaElement));

    click('#pgn-open');
    expect(panel().hidden).toBe(true);
    expect(opener.getAttribute('aria-expanded')).toBe('false');

    click('#pgn-open');
    click('#pgn-close');
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(opener);
  });

  it('rend la partie collée et referme le volet', () => {
    click('#pgn-open');
    write('1. e4 e5 *');

    expect(onGame).toHaveBeenCalledExactlyOnceWith(readPgn('1. e4 e5 *'), false);
    expect(panel().hidden).toBe(true);
  });

  it('rend la première de plusieurs parties, et dit qu’il y en a d’autres', () => {
    write('1. e4 e5 * 1. d4 *');

    expect(onGame).toHaveBeenCalledExactlyOnceWith(readPgn('1. e4 e5 *'), true);
  });

  it('dit pourquoi il refuse un PGN, jusqu’au prochain essai', () => {
    click('#pgn-open');
    write('1. e5 *');
    expect(onGame).not.toHaveBeenCalled();
    expect(panel().hidden).toBe(false);
    expect(problem().hidden).toBe(false);
    expect(problem().textContent).toBe('Coup 1 des blancs illégal : « e5 ».');

    write('1. e4 *');
    click('#pgn-open');
    expect(problem().hidden).toBe(true);
  });

  it('lit le fichier choisi, et accepte ensuite le même', async () => {
    const input = elementOf('#pgn-file', HTMLInputElement);
    const emptied = vi.spyOn(input, 'value', 'set');
    choose(new File(['1. d4 *'], 'partie.pgn'));
    await vi.waitFor(() => {
      expect(onGame).toHaveBeenCalledExactlyOnceWith(readPgn('1. d4 *'), false);
    });

    expect(emptied).toHaveBeenCalledExactlyOnceWith('');
  });

  it('dit qu’un fichier ne se lit pas', async () => {
    const file = new File([], 'partie.pgn');
    vi.spyOn(file, 'text').mockRejectedValue(new Error('NotReadableError'));
    choose(file);

    await vi.waitFor(() => {
      expect(problem().textContent).toBe('Ce fichier ne se lit pas.');
    });
    expect(problem().hidden).toBe(false);
  });

  it('ne fait rien quand on referme le choix du fichier sans choisir', () => {
    click('#pgn-open');
    choose();

    expect(panel().hidden).toBe(false);
    expect(problem().hidden).toBe(true);
    expect(onGame).not.toHaveBeenCalled();
  });
});
