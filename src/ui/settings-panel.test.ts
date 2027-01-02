// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import html from '../../index.html?raw';
import { HAND_LIMITS } from '../scene/carry';
import type { Settings } from '../scene/settings';
import SETTINGS from '../scene/settings.test.json';
import { elementOf } from './element';
import { type SettingsPanel, connectSettingsPanel } from './settings-panel';

const root = () => elementOf('#settings .lil-root', HTMLElement);
/** Le réglage de ce nom, dans ce dossier du panneau ou hors de tout dossier. */
function controller(name: string, folder = 'Réglages'): HTMLElement {
  const gui = [...document.querySelectorAll<HTMLElement>('#settings .lil-gui')].find(
    (element) => element.querySelector('.lil-title')?.textContent === folder,
  );
  const rows = gui?.querySelectorAll<HTMLElement>(':scope > .lil-children > .lil-controller') ?? [];
  const row = [...rows].find((element) => element.querySelector('.lil-name')?.textContent === name);
  if (!row) throw new Error(`pas de réglage « ${name} » dans « ${folder} »`);
  return row;
}
const input = (name: string, folder?: string) => {
  const field = controller(name, folder).querySelector('input');
  if (!field) throw new Error(`« ${name} » ne se règle pas`);
  return field;
};
const set = (value: number, name: string, folder?: string) => {
  const field = input(name, folder);
  field.value = String(value);
  field.dispatchEvent(new Event('input'));
};
const copyButton = () =>
  elementOf('#settings .lil-root > .lil-children > .lil-controller button', HTMLButtonElement);

let apply: ReturnType<typeof vi.fn<(tuned: Settings) => void>>;
let panel: SettingsPanel;
const applied = () => {
  const [tuned] = apply.mock.lastCall ?? [];
  if (!tuned) throw new Error('aucun réglage appliqué');
  return tuned;
};

/** Ouvre une page neuve, dont le panneau part de ces réglages. */
function open(settings: Settings) {
  document.documentElement.innerHTML = html.replace(/<script[^]*<\/script>|<link[^>]*>/g, '');
  apply = vi.fn();
  panel = connectSettingsPanel(settings, apply);
}

beforeEach(() => {
  open(SETTINGS);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('connectSettingsPanel', () => {
  it('attend replié, sous son nom, et s’ouvre d’un toucher', async () => {
    const title = elementOf('#settings .lil-root > .lil-title', HTMLElement);
    expect(title.textContent).toBe('Réglages');
    expect(root().classList.contains('lil-closed')).toBe(true);
    title.click();
    await vi.waitFor(() => {
      expect(root().classList.contains('lil-closed')).toBe(false);
    });
    expect(apply).not.toHaveBeenCalled();
  });

  it('règle la vue, les lumières et la vitesse, sans toucher aux réglages de départ', () => {
    const before = structuredClone(SETTINGS);
    set(-30, 'Autour', 'Vue');
    set(50, 'Hauteur', 'Vue');
    set(0.5, 'Éloignement', 'Vue');
    set(1.5, 'Tours par minute', 'Vue');
    set(4, 'Principale', 'Lumières');
    set(100, 'Autour', 'Lumières');
    set(70, 'Hauteur', 'Lumières');
    set(2, 'Ambiante', 'Lumières');
    set(3, 'Vitesse des gestes');

    expect(apply).toHaveBeenCalledTimes(9);
    expect(applied()).toEqual({
      near: { azimuth: -30, elevation: 50, radius: 0.5, x: 0, z: 0 },
      far: SETTINGS.far,
      turns: 1.5,
      light: { key: 4, azimuth: 100, elevation: 70, ambient: 2 },
      speed: 3,
    });
    expect(SETTINGS).toEqual(before);
  });

  const hands = ['Hauteur (mm)', 'Saisie (s)', 'Vitesse du trajet'];
  const shown = () => hands.map((name) => input(name, 'Geste').value);

  it('montre le geste de la page quand le fichier n’en dit rien, et ne le rend qu’une fois réglé', () => {
    expect(shown()).toEqual(['8', '0.35', '1']);
    set(2, 'Vitesse des gestes');
    expect(applied()).toEqual({ ...SETTINGS, speed: 2 });
    expect(applied()).not.toHaveProperty('hand');

    set(12, 'Hauteur (mm)', 'Geste');
    expect(applied().hand).toEqual({ clearance: 12, handling: 0.35, travel: 1 });
    set(0.5, 'Saisie (s)', 'Geste');
    set(1.45, 'Vitesse du trajet', 'Geste');
    expect(applied()).toEqual({
      ...SETTINGS,
      speed: 2,
      hand: { clearance: 12, handling: 0.5, travel: 1.45 },
    });
  });

  it('montre et rend le geste du fichier, sans y toucher', () => {
    const settings = { ...SETTINGS, hand: { clearance: 15, handling: 0.6, travel: 2 } };
    open(settings);
    expect(shown()).toEqual(['15', '0.6', '2']);
    set(2, 'Vitesse des gestes');
    expect(applied().hand).toEqual({ clearance: 15, handling: 0.6, travel: 2 });

    set(3, 'Vitesse du trajet', 'Geste');
    expect(applied().hand).toEqual({ clearance: 15, handling: 0.6, travel: 3 });
    expect(settings.hand.travel).toBe(2);
  });

  it.each([
    ['Hauteur (mm)', 'clearance'],
    ['Saisie (s)', 'handling'],
    ['Vitesse du trajet', 'travel'],
  ] as const)('garde le geste dans ses bornes, de cran en cran : %s', (name, key) => {
    const [min, max, step] = HAND_LIMITS[key];
    for (const [asked, given] of [[-1000, min], [1000, max], [min + 1.4 * step, min + step]] as const) {
      set(asked, name, 'Geste');
      expect(applied().hand?.[key]).toBeCloseTo(given, 9);
    }
  });

  it('montre la vue où la main a mené la caméra, sans l’appliquer de nouveau', () => {
    panel.show({ azimuth: 80, elevation: 20, radius: 0.75, x: 0.1, z: 0.2 });

    expect(input('Autour', 'Vue').value).toBe('80');
    expect(input('Hauteur', 'Vue').value).toBe('20');
    expect(input('Éloignement', 'Vue').value).toBe('0.75');
    expect(apply).not.toHaveBeenCalled();
    set(2, 'Vitesse des gestes');
    expect(applied().near).toEqual({ azimuth: 80, elevation: 20, radius: 0.75, x: 0.1, z: 0.2 });
  });

  it('copie tous les réglages comme le fichier les écrit, au millième, et le dit', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    panel.show({ azimuth: 80.12345, elevation: 20, radius: 0.75, x: 0, z: 0 });
    expect(copyButton().textContent).toBe('Copier les réglages');
    copyButton().click();
    await vi.advanceTimersByTimeAsync(0);

    const text = writeText.mock.lastCall?.[0] ?? '';
    expect(JSON.parse(text)).toEqual({
      ...SETTINGS,
      near: { azimuth: 80.123, elevation: 20, radius: 0.75, x: 0, z: 0 },
    });
    expect(text).toContain('\n  "turns": 0,\n');
    expect(copyButton().textContent).toBe('Réglages copiés');
    vi.advanceTimersByTime(1999);
    expect(copyButton().textContent).toBe('Réglages copiés');
    vi.advanceTimersByTime(1);
    expect(copyButton().textContent).toBe('Copier les réglages');
  });

  it('montre le texte à copier à la main quand le navigateur refuse de le faire', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const prompt = vi.fn<(message?: string, text?: string) => null>();
    vi.stubGlobal('prompt', prompt);
    copyButton().click();

    await vi.waitFor(() => {
      expect(prompt).toHaveBeenCalledOnce();
    });
    expect(prompt.mock.lastCall?.[0]).toBe('Copiez ces réglages :');
    expect(JSON.parse(prompt.mock.lastCall?.[1] ?? '')).toEqual(SETTINGS);
    expect(copyButton().textContent).toBe('Copier les réglages');
  });

  it('retire les lumières quand un décor apporte les siennes, et rien d’autre', () => {
    const shown = () =>
      [...document.querySelectorAll<HTMLElement>('#settings .lil-children > .lil-gui')]
        .filter((folder) => folder.style.display !== 'none')
        .map((folder) => folder.querySelector('.lil-title')?.textContent);
    expect(shown()).toEqual(['Vue', 'Lumières', 'Geste']);
    panel.forgetLights();
    expect(shown()).toEqual(['Vue', 'Geste']);
  });

  it('range le lien vers le code source et celui des licences', () => {
    const links = [...root().querySelectorAll('a')].map((link) => link.getAttribute('href'));

    expect(links).toEqual(['https://github.com/theodubus/3D-chess', 'licences.txt']);
  });
});
