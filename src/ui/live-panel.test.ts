// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest';
import html from '../../index.html?raw';
import type { Player, StartPlayer } from '../engine/player';
import { elementOf } from './element';
import { type OnLive, connectLivePanel } from './live-panel';

const button = (selector: string) => elementOf(selector, HTMLButtonElement);
const shown = (selector: string) => !elementOf(selector, HTMLElement).hidden;
const text = (selector: string) => elementOf(selector, HTMLElement).textContent;
const progress = () => elementOf('#live-progress', HTMLProgressElement);
const choose = (selector: string, label: string) => {
  const select = elementOf(selector, HTMLSelectElement);
  const option = [...select.options].find((choice) => choice.text === label);
  if (!option) throw new Error(`pas de choix « ${label} »`);
  select.value = option.value;
};
const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Un lancement que le test mène : ce qu'on y télécharge, puis le joueur ou l'échec. */
interface Launch {
  download: (share: number) => void;
  ready: (player: Player) => void;
  fail: (error: unknown) => void;
}
let launches: Launch[];
let onLive: ReturnType<typeof vi.fn<OnLive>>;

function newPlayer() {
  return { search: vi.fn<Player['search']>(), dispose: vi.fn(() => Promise.resolve()) };
}
const last = () => {
  const launch = launches.at(-1);
  if (!launch) throw new Error('rien n’est lancé');
  return launch;
};

beforeEach(() => {
  document.documentElement.innerHTML = html.replace(/<script[^]*<\/script>|<link[^>]*>/g, '');
  launches = [];
  onLive = vi.fn<OnLive>();
  const startPlayer: StartPlayer = (download) =>
    new Promise((ready, fail) => {
      launches.push({ download, ready, fail });
    });
  connectLivePanel(startPlayer, onLive);
  button('#live-open').click();
});

it('connectLivePanel propose des cadences que la pendule sait afficher, et part sur une rapide', () => {
  const control = elementOf('#live-control', HTMLSelectElement);
  expect(control.selectedOptions[0]?.text).toBe('2 min + 1 s');
  expect(control.options.length).toBeGreaterThan(5);
  for (const { text: label } of control.options) expect(parseInt(label)).toBeLessThan(100);
  expect(launches).toHaveLength(0);
});

it.each([
  ['2 min + 1 s', 'Arrêtée', { control: { initialMs: 120_000, incrementMs: 1000 }, clockDuringGestures: false }],
  ['10 min', 'Qui tourne', { control: { initialMs: 600_000, incrementMs: 0 }, clockDuringGestures: true }],
])('rend le joueur prêt et les choix de sa partie, puis se ferme : %s, %s', async (control, clock, settings) => {
  choose('#live-control', control);
  choose('#live-clock', clock);
  button('#live-start').click();
  const player = newPlayer();
  last().ready(player);
  await settled();

  expect(onLive).toHaveBeenCalledExactlyOnceWith(player, settings);
  expect(shown('#live-panel')).toBe(false);
  expect(player.dispose).not.toHaveBeenCalled();
});

it('montre le téléchargement, puis le démarrage, sans récrire ce qui se lit déjà', () => {
  expect(shown('#live-loading')).toBe(false);
  button('#live-start').click();
  expect([shown('#live-loading'), button('#live-start').disabled]).toEqual([true, true]);
  expect([text('#live-task'), shown('#live-progress')]).toEqual(['Démarrage du moteur…', false]);

  last().download(0.25);
  expect([text('#live-task'), shown('#live-progress')]).toEqual(['Téléchargement du moteur…', true]);
  expect(progress().value).toBe(0.25);
  const written = elementOf('#live-task', HTMLElement).firstChild;
  last().download(0.5);
  expect(progress().value).toBe(0.5);
  expect(elementOf('#live-task', HTMLElement).firstChild).toBe(written);

  last().download(1);
  expect([text('#live-task'), shown('#live-progress')]).toEqual(['Démarrage du moteur…', false]);
});

it('dit pourquoi le moteur ne vient pas, et laisse réessayer', async () => {
  button('#live-start').click();
  last().fail(new Error('Le moteur n’a pas pu être téléchargé (404).'));
  await settled();
  expect([text('#live-error'), shown('#live-error')]).toEqual(['Le moteur n’a pas pu être téléchargé (404).', true]);
  expect([shown('#live-loading'), button('#live-start').disabled]).toEqual([false, false]);

  button('#live-start').click();
  expect(shown('#live-error')).toBe(false);
  last().fail('coupé');
  await settled();
  expect(text('#live-error')).toBe('coupé');
  button('#live-close').click();
  button('#live-open').click();
  expect(shown('#live-error')).toBe(false);
  expect(onLive).not.toHaveBeenCalled();
});

it('renonce quand on ferme le volet : le moteur qui arrive ensuite est arrêté', async () => {
  button('#live-start').click();
  button('#live-close').click();
  button('#live-open').click();
  expect([shown('#live-loading'), button('#live-start').disabled]).toEqual([false, false]);
  button('#live-start').click();

  const [late, player] = [newPlayer(), newPlayer()];
  launches[0]?.ready(late);
  await settled();
  expect(late.dispose).toHaveBeenCalledOnce();
  expect(onLive).not.toHaveBeenCalled();
  expect([shown('#live-panel'), shown('#live-loading')]).toEqual([true, true]);

  last().ready(player);
  await settled();
  expect(onLive).toHaveBeenCalledOnce();
  expect(onLive.mock.lastCall?.[0]).toBe(player);
});

it('tait l’échec d’un lancement auquel on a renoncé', async () => {
  button('#live-start').click();
  button('#live-close').click();
  button('#live-open').click();
  button('#live-start').click();
  launches[0]?.fail(new Error('coupé'));
  await settled();
  expect([shown('#live-error'), shown('#live-loading')]).toEqual([false, true]);
});
