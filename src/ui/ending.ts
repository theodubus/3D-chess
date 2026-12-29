import type { LiveEnd } from '../game/live';

const REASONS = {
  checkmate: 'Échec et mat',
  stalemate: 'Pat',
  material: 'Plus assez de pièces pour mater',
  repetition: 'Même position pour la troisième fois',
  fifty: 'Cinquante coups sans prise ni coup de pion',
  time: 'Temps écoulé',
};

/** Comment la partie a fini, tel que la page le dit. */
export function describeEnd(end: LiveEnd): string {
  if (end.reason === 'stopped') return 'Partie arrêtée.';
  if (end.reason === 'error') return `Partie interrompue. ${end.message}`;
  if (end.reason === 'time' && !end.winner) return 'Temps écoulé contre un roi seul : partie nulle.';
  const winner = end.winner === 'w' ? 'blancs' : 'noirs';
  return `${REASONS[end.reason]} : ${end.winner ? `les ${winner} gagnent` : 'partie nulle'}.`;
}
