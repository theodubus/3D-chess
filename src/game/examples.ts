import deepBlue from './examples/deep-blue.pgn?raw';
import evergreen from './examples/evergreen.pgn?raw';
import immortal from './examples/immortal.pgn?raw';
import opera from './examples/opera.pgn?raw';
import specialMoves from './special-moves.pgn?raw';

/** Une partie que la page propose ; sa source est dans l'en-tête de son PGN. */
export interface Example {
  name: string;
  /** Qui la joue, et quand. */
  about: string;
  pgn: string;
}

export const EXAMPLES: readonly Example[] = [
  { name: 'L’Immortelle', about: 'Anderssen – Kieseritzky, 1851', pgn: immortal },
  { name: 'La Toujours verte', about: 'Anderssen – Dufresne, 1852', pgn: evergreen },
  { name: 'La partie de l’Opéra', about: 'Morphy – Brunswick et Isouard, 1858', pgn: opera },
  { name: 'Deep Blue bat Kasparov', about: 'Deep Blue – Kasparov, 1997', pgn: deepBlue },
  { name: 'Coups spéciaux', about: 'Roques, prise en passant, promotion', pgn: specialMoves },
];
