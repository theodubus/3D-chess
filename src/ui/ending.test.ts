import { expect, it } from 'vitest';
import type { LiveEnd } from '../game/live';
import { describeEnd } from './ending';

it.each<[LiveEnd, string]>([
  [{ reason: 'checkmate', winner: 'w' }, 'Échec et mat : les blancs gagnent.'],
  [{ reason: 'checkmate', winner: 'b' }, 'Échec et mat : les noirs gagnent.'],
  [{ reason: 'time', winner: 'b' }, 'Temps écoulé : les noirs gagnent.'],
  [{ reason: 'time' }, 'Temps écoulé contre un roi seul : partie nulle.'],
  [{ reason: 'stalemate' }, 'Pat : partie nulle.'],
  [{ reason: 'material' }, 'Plus assez de pièces pour mater : partie nulle.'],
  [{ reason: 'repetition' }, 'Même position pour la troisième fois : partie nulle.'],
  [{ reason: 'fifty' }, 'Cinquante coups sans prise ni coup de pion : partie nulle.'],
  [{ reason: 'stopped' }, 'Partie arrêtée.'],
  [{ reason: 'error', message: 'Délai dépassé.' }, 'Partie interrompue. Délai dépassé.'],
])('describeEnd dit comment la partie a fini : %o', (end, text) => {
  expect(describeEnd(end)).toBe(text);
});
