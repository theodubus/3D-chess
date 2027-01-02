import { GUI } from 'lil-gui';
import { LIMITS } from '../scene/camera';
import { HAND, HAND_LIMITS } from '../scene/carry';
import type { Settings, View } from '../scene/settings';
import { elementOf } from './element';

const COPY = 'Copier les réglages';

export interface SettingsPanel {
  /** Montre la vue où la main a mené la caméra : ce sera la vue copiée. */
  show(view: View): void;
  /** Retire le réglage des lumières : un décor apporte les siennes. */
  forgetLights(): void;
}

/** Les réglages tels qu'ils s'écrivent dans `settings.json`, au millième. */
function written(settings: Settings): string {
  const rounded = (_: string, value: unknown) =>
    typeof value === 'number' ? Math.round(value * 1000) / 1000 : value;
  return JSON.stringify(settings, rounded, 2);
}

/**
 * Le panneau où l'on règle la vue, les lumières et le geste, replié au départ. Il
 * rend tous les réglages à chaque changement, et les copie pour qui les garde.
 */
export function connectSettingsPanel(
  settings: Settings,
  apply: (tuned: Settings) => void,
): SettingsPanel {
  const tuned = structuredClone(settings);
  const gui = new GUI({ container: elementOf('#settings', HTMLElement), title: 'Réglages' });
  gui.close();

  const view = gui.addFolder('Vue');
  view.add(tuned.near, 'azimuth', -180, 180).decimals(0).name('Autour');
  view.add(tuned.near, 'elevation', LIMITS.lowest, LIMITS.highest).decimals(0).name('Hauteur');
  view.add(tuned.near, 'radius', 0.1, LIMITS.radius).decimals(2).name('Éloignement');
  view.add(tuned, 'turns', 0, 4, 0.1).name('Tours par minute');

  const light = gui.addFolder('Lumières');
  light.add(tuned.light, 'key', 0, 6, 0.1).name('Principale');
  light.add(tuned.light, 'azimuth', -180, 180, 1).name('Autour');
  light.add(tuned.light, 'elevation', 15, 90, 1).name('Hauteur');
  light.add(tuned.light, 'ambient', 0, 3, 0.1).name('Ambiante');

  const hand = { ...HAND, ...tuned.hand };
  const gesture = gui.addFolder('Geste');
  gesture.add(hand, 'clearance', ...HAND_LIMITS.clearance).name('Hauteur (mm)');
  gesture.add(hand, 'handling', ...HAND_LIMITS.handling).name('Saisie (s)');
  gesture.add(hand, 'travel', ...HAND_LIMITS.travel).name('Vitesse du trajet');

  gui.add(tuned, 'speed', 0.25, 4, 0.05).name('Vitesse des gestes');
  gui.onChange(({ object }) => {
    // Un geste auquel on n'a pas touché reste hors des réglages : ce sera celui de la
    // page, même s'il change un jour.
    if (object === hand) tuned.hand = hand;
    apply(tuned);
  });

  const copy = async () => {
    const text = written(tuned);
    try {
      await navigator.clipboard.writeText(text);
      copying.name('Réglages copiés');
      setTimeout(() => copying.name(COPY), 2000);
    } catch {
      // Le navigateur refuse parfois d'écrire à la place de la main : elle copie alors.
      window.prompt('Copiez ces réglages :', text);
    }
  };
  const copying = gui.add({ copy }, 'copy').name(COPY);
  gui.$children.append(elementOf('#about', HTMLElement));

  return {
    show(seen) {
      Object.assign(tuned.near, seen);
      for (const controller of view.controllers) controller.updateDisplay();
    },
    forgetLights() {
      light.hide();
    },
  };
}
