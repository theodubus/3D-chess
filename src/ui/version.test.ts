// @vitest-environment happy-dom
import { type MockInstance, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import html from '../../index.html?raw';
import { elementOf } from './element';
import { watchVersion } from './version';

const OPENED = '2026-12-29T17:39:12.345Z';
const page = (builtAt?: string) =>
  html
    .replace(/<script[^]*<\/script>|<link[^>]*>/g, '')
    .replace('</head>', builtAt ? `<meta name="built-at" content="${builtAt}"></head>` : '</head>');

const version = () => elementOf('#version', HTMLElement).textContent;
const update = () => elementOf('#update', HTMLElement);

let online: ReturnType<typeof vi.fn<typeof fetch>>;
let hidden: boolean;
let listen: MockInstance<typeof document.addEventListener>;

/** Ouvre la page construite à ce moment, quand celle-ci est en ligne, et laisse finir la lecture. */
async function open(builtAt: string | undefined, answer: () => Promise<Response>) {
  document.documentElement.innerHTML = page(builtAt);
  online = vi.fn<typeof fetch>(answer);
  vi.stubGlobal('fetch', online);
  watchVersion();
  await settle();
}

/** Laisse finir les lectures en cours : elles n'attendent que des promesses déjà tenues. */
const settle = () => new Promise((done) => setTimeout(done));
const served = (builtAt?: string) => () => Promise.resolve(new Response(page(builtAt)));

/** Quitte l'onglet, ou y revient. */
async function turnTo(state: 'visible' | 'hidden') {
  hidden = state === 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
  await settle();
}

beforeEach(() => {
  hidden = false;
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  listen = vi.spyOn(document, 'addEventListener');
});

afterEach(() => {
  // Le document reste d'un test à l'autre : sans cela, chaque page y laisserait son écoute.
  for (const [type, listener] of listen.mock.calls) document.removeEventListener(type, listener);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('watchVersion', () => {
  it.each([
    [OPENED, 'Version du 29 déc. 2026, 18:39'],
    ['2027-07-01T22:05:00.000Z', 'Version du 2 juil. 2027, 00:05'],
  ])('dit de quand date la page ouverte, à l’heure de Paris : %s', async (builtAt, text) => {
    await open(builtAt, served(builtAt));

    expect(version()).toBe(text);
  });

  it('propose la page en ligne si elle est plus récente, et la recharge d’un toucher', async () => {
    const reload = vi.spyOn(location, 'reload').mockReturnValue();
    await open(OPENED, served('2026-12-29T17:39:13.000Z'));

    expect(update().hidden).toBe(false);
    expect(update().textContent).toContain('Une version plus récente est en ligne.');
    expect(reload).not.toHaveBeenCalled();
    elementOf('#reload', HTMLButtonElement).click();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('demande la page elle-même, sans se fier à ce que le navigateur en garde', async () => {
    await open(OPENED, served(OPENED));

    expect(online).toHaveBeenCalledExactlyOnceWith(location.href, { cache: 'reload' });
  });

  it.each([
    ['à jour', served(OPENED)],
    ['plus ancienne en ligne', served('2026-12-29T17:39:11.000Z')],
    ['une page qui ne dit pas sa date', served()],
    ['aucun réseau', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['une lecture coupée', () => Promise.resolve(new Response(new ReadableStream({
      start(stream) {
        stream.error(new TypeError('network error'));
      },
    })))],
  ])('ne propose rien : %s', async (_, answer) => {
    await open(OPENED, answer);

    expect(online).toHaveBeenCalledOnce();
    expect(update().hidden).toBe(true);
  });

  it('regarde de nouveau quand on revient à l’onglet, et pas quand on le quitte', async () => {
    await open(OPENED, served(OPENED));
    online.mockImplementation(served('2026-12-30T08:00:00.000Z'));
    await turnTo('hidden');
    expect(online).toHaveBeenCalledOnce();
    expect(update().hidden).toBe(true);

    await turnTo('visible');
    expect(update().hidden).toBe(false);
  });

  it('ne dit rien et ne demande rien d’une page qui n’est pas construite', async () => {
    await open(undefined, served(OPENED));
    await turnTo('visible');

    expect(version()).toBe('');
    expect(online).not.toHaveBeenCalled();
  });
});
