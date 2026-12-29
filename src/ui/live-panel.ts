import { TIME_CONTROLS, type TimeControl } from '../../vendor/shallowred/src/GameClock';
import type { Player, StartPlayer } from '../engine/player';
import type { LiveSettings } from '../game/live';
import { elementOf } from './element';
import { Panel } from './panel';

/** Un coup toutes les trois ou quatre secondes : plus lent, le spectacle attend. */
const USUAL: TimeControl = { initialMs: 120_000, incrementMs: 1000 };

/** Un moteur qui attend sa partie, et ce qu'on a choisi pour elle. */
export type OnLive = (player: Player, settings: LiveSettings) => void;

/**
 * Le volet où régler une partie en direct et la lancer. Le moteur se télécharge au premier
 * lancement ; fermer le volet avant qu'il soit prêt y renonce.
 */
export function connectLivePanel(startPlayer: StartPlayer, onLive: OnLive): void {
  const control = elementOf('#live-control', HTMLSelectElement);
  const clock = elementOf('#live-clock', HTMLSelectElement);
  const start = elementOf('#live-start', HTMLButtonElement);
  const loading = elementOf('#live-loading', HTMLElement);
  const task = elementOf('#live-task', HTMLElement);
  const progress = elementOf('#live-progress', HTMLProgressElement);
  const problem = elementOf('#live-error', HTMLElement);

  const written = ({ initialMs, incrementMs }: TimeControl) => [initialMs, incrementMs].join(' ');
  for (const choice of TIME_CONTROLS) {
    const option = document.createElement('option');
    option.textContent = choice.label;
    option.value = written(choice);
    control.append(option);
  }
  control.value = written(USUAL);

  const wait = (waiting: boolean) => {
    start.disabled = waiting;
    loading.hidden = !waiting;
  };
  const showShare = (share: number) => {
    const text = share < 1 ? 'Téléchargement du moteur…' : 'Démarrage du moteur…';
    // Récrit à chaque morceau, le même texte serait relu par un lecteur d'écran.
    if (task.textContent !== text) task.textContent = text;
    progress.hidden = share === 1;
    progress.value = share;
  };

  // Le lancement qu'on attend : un moteur qui arrive pour un autre ne jouera pas.
  let awaited: symbol | undefined;
  const panel = new Panel('live', control, () => {
    awaited = undefined;
    wait(false);
    problem.hidden = true;
  });

  const launch = async () => {
    const launched = (awaited = Symbol('lancement'));
    problem.hidden = true;
    showShare(1);
    wait(true);
    let player: Player;
    try {
      player = await startPlayer(showShare);
    } catch (error) {
      if (launched !== awaited) return;
      wait(false);
      problem.textContent = error instanceof Error ? error.message : String(error);
      problem.hidden = false;
      return;
    }
    if (launched !== awaited) {
      void player.dispose();
      return;
    }
    panel.toggle(false);
    const [initialMs = 0, incrementMs = 0] = control.value.split(' ').map(Number);
    onLive(player, { control: { initialMs, incrementMs }, clockDuringGestures: clock.value === 'runs' });
  };
  start.addEventListener('click', () => {
    void launch();
  });
}
