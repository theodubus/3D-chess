import { Chess, type Color } from 'chess.js';
import { type Aside, emptyAside } from './aside';
import { type Gesture, applyGesture, gesturesOf } from './gestures';
import { withoutAsides } from './pgn-text';
import { type Position, positionOf } from './position';

/** Un demi-coup : son numéro, qui joue, ce qu'il s'écrit, et les gestes qui le jouent. */
export interface Ply {
  number: number;
  color: Color;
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
    chess.loadPgn(withoutAsides(text));
  } catch (error) {
    throw new PgnError(explain(error, text, chess), { cause: error });
  }

  const moves = chess.history({ verbose: true });
  const game: Game = {
    start: positionOf(new Chess(moves[0]?.before ?? chess.fen())),
    plies: moves.map((move) => ({
      number: new Chess(move.before).moveNumber(),
      color: move.color,
      san: move.san,
      gestures: gesturesOf(move),
    })),
  };
  try {
    positionAfter(game, game.plies.length);
  } catch (error) {
    // chess.js croit une balise FEN qui permet un roque sans tour : la partie
    // casserait en route, sous les yeux.
    throw new PgnError(BAD_START, { cause: error });
  }
  return game;
}

/** La position après ce nombre de demi-coups, 0 pour le départ. */
export function positionAfter(game: Game, count: number): Position {
  return stateAfter(game, count).position;
}

/** Les pièces sorties de l'échiquier après ce nombre de demi-coups, chacune à sa place. */
export function asideAfter(game: Game, count: number): Aside {
  return stateAfter(game, count).aside;
}

function stateAfter({ start, plies }: Game, count: number): { position: Position; aside: Aside } {
  const position = new Map(start);
  const aside = emptyAside();
  for (const { gestures } of plies.slice(0, count)) {
    for (const gesture of gestures) applyGesture(position, gesture, aside);
  }
  return { position, aside };
}

const BAD_START = 'La position de départ, dans la balise FEN, est refusée.';
const ILLEGAL_MOVE = 'Invalid move in PGN: ';

/** Où la lecture s'est arrêtée : chess.js ne le dit qu'à moitié, et en anglais. */
function explain(error: unknown, text: string, chess: Chess): string {
  const place = syntaxErrorPlace(error);
  if (place) {
    const line = text.split('\n')[place.line - 1] ?? '';
    return `PGN illisible à la ligne ${String(place.line)}, colonne ${String(place.column)} : « ${around(line, place.column)} ».`;
  }

  const message = error instanceof Error ? error.message : String(error);
  if (message.startsWith(ILLEGAL_MOVE)) {
    // chess.js s'arrête sur la position où le coup est refusé.
    const side = chess.turn() === 'w' ? 'blancs' : 'noirs';
    const move = message.slice(ILLEGAL_MOVE.length);
    return `Coup ${String(chess.moveNumber())} des ${side} illégal : « ${move} ».`;
  }
  return BAD_START;
}

// Un PGN tient souvent sur une seule ligne : un message n'en cite qu'un bout.
const CONTEXT = 30;

function around(line: string, column: number): string {
  const start = Math.max(0, column - 1 - CONTEXT);
  const end = column + CONTEXT;
  const before = start > 0 ? '…' : '';
  const after = end < line.length ? '…' : '';
  return before + line.slice(start, end).trim() + after;
}

/** La place que l'analyseur de chess.js joint à ses erreurs de syntaxe, sans la typer. */
function syntaxErrorPlace(error: unknown): { line: number; column: number } | undefined {
  if (!(error instanceof Error) || !('location' in error)) return undefined;
  return (error.location as { start: { line: number; column: number } }).start;
}
