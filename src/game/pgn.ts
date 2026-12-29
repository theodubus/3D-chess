import { Chess } from 'chess.js';
import { type Gesture, gesturesOf } from './gestures';
import { type Position, positionOf } from './position';

/** Un demi-coup : ce qu'il s'écrit, et les gestes qui le jouent. */
export interface Ply {
  san: string;
  gestures: Gesture[];
}

export interface Game {
  start: Position;
  plies: Ply[];
}

/** Un PGN refusé ; son message, en français, dit où, et se montre tel quel. */
export class PgnError extends Error {}

/** Lit une partie en PGN, depuis la position de départ ou celle de sa balise `FEN`. */
export function readPgn(text: string): Game {
  if (text.trim() === '') throw new PgnError('Le PGN est vide.');

  const chess = new Chess();
  try {
    chess.loadPgn(text);
  } catch (error) {
    throw new PgnError(explain(error, text, chess), { cause: error });
  }

  const moves = chess.history({ verbose: true });
  return {
    start: positionOf(new Chess(moves[0]?.before ?? chess.fen())),
    plies: moves.map((move) => ({ san: move.san, gestures: gesturesOf(move) })),
  };
}

const ILLEGAL_MOVE = 'Invalid move in PGN: ';

/** Où la lecture s'est arrêtée : chess.js ne le dit qu'à moitié, et en anglais. */
function explain(error: unknown, text: string, chess: Chess): string {
  const place = syntaxErrorPlace(error);
  if (place) {
    const line = text.split('\n')[place.line - 1]?.trim() ?? '';
    return `PGN illisible à la ligne ${String(place.line)}, colonne ${String(place.column)} : « ${line} ».`;
  }

  const message = error instanceof Error ? error.message : String(error);
  if (message.startsWith(ILLEGAL_MOVE)) {
    // chess.js s'arrête sur la position où le coup est refusé.
    const side = chess.turn() === 'w' ? 'blancs' : 'noirs';
    const move = message.slice(ILLEGAL_MOVE.length);
    return `Coup ${String(chess.moveNumber())} des ${side} illégal : « ${move} ».`;
  }
  return 'La position de départ, dans la balise FEN, est refusée.';
}

/** La place que l'analyseur de chess.js joint à ses erreurs de syntaxe, sans la typer. */
function syntaxErrorPlace(error: unknown): { line: number; column: number } | undefined {
  if (!(error instanceof Error) || !('location' in error)) return undefined;
  return (error.location as { start: { line: number; column: number } }).start;
}
