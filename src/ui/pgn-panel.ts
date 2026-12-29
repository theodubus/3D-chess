import { EXAMPLES } from '../game/examples';
import { type Game, PgnError, readPgn } from '../game/pgn';
import { firstGame } from '../game/pgn-text';
import { elementOf } from './element';
import { Panel } from './panel';

/** Une partie que la page a su lire, et si son texte en contenait d'autres. */
export type OnGame = (game: Game, others: boolean) => void;

/**
 * Le volet où choisir une partie en exemple, coller un PGN, ou en ouvrir un depuis un
 * fichier. Un texte refusé y dit pourquoi, et la partie en cours n'en sait rien.
 */
export function connectPgnPanel(onGame: OnGame): void {
  const text = elementOf('#pgn-text', HTMLTextAreaElement);
  const file = elementOf('#pgn-file', HTMLInputElement);
  const problem = elementOf('#pgn-error', HTMLElement);

  const panel = new Panel('pgn', text, () => {
    problem.hidden = true;
  });
  const refuse = (message: string) => {
    problem.textContent = message;
    problem.hidden = false;
  };
  const read = (source: string) => {
    const { pgn, others } = firstGame(source);
    let game: Game;
    try {
      game = readPgn(pgn);
    } catch (error) {
      if (!(error instanceof PgnError)) throw error;
      refuse(error.message);
      return;
    }
    panel.toggle(false);
    onGame(game, others);
  };

  for (const { name, about, pgn } of EXAMPLES) {
    const button = document.createElement('button');
    const details = document.createElement('small');
    details.textContent = about;
    button.append(name, details);
    button.addEventListener('click', () => {
      read(pgn);
    });
    elementOf('#examples', HTMLElement).append(button);
  }

  elementOf('#pgn-read', HTMLButtonElement).addEventListener('click', () => {
    read(text.value);
  });
  file.addEventListener('change', () => {
    const [chosen] = file.files ?? [];
    void chosen?.text().then(read, () => {
      refuse('Ce fichier ne se lit pas.');
    });
    // Vidé, le champ signale aussi le même fichier choisi deux fois.
    file.value = '';
  });
}
