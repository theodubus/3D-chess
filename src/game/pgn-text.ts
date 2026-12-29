// Ce dont un texte PGN est fait : un commentaire ou une ligne ignorée, que le
// groupe capture ; une balise, un mot, ou un signe seul.
const TOKEN = /(\{[^}]*\}|;.*|^%.*)|\[\s*\w+\s+"(?:\\.|[^"\\])*"\s*\]|[^\s{;()[]+|\S/gm;
const RESULTS = new Set(['1-0', '0-1', '1/2-1/2', '*']);

function blank(token: string): string {
  return token.replace(/\S/g, ' ');
}

/**
 * Le même texte, commentaires et variantes changés en espaces : chess.js refuse
 * deux commentaires de suite, que les parties analysées de lichess contiennent.
 * Tout le reste garde sa place, qu'un message d'erreur peut donc citer.
 */
export function withoutAsides(text: string): string {
  const uncommented = text.replace(TOKEN, (token: string, comment?: string) =>
    comment === undefined ? token : blank(token),
  );
  let depth = 0;
  const bare = uncommented.replace(TOKEN, (token) => {
    if (token === '(') depth += 1;
    const aside = depth > 0;
    if (token === ')') depth -= 1;
    return aside ? blank(token) : token;
  });
  // Une parenthèse jamais fermée effacerait la suite de la partie en silence :
  // chess.js, devant les variantes, dit où elle est.
  return depth === 0 ? bare : uncommented;
}

/** La première partie d'un texte, et s'il en contient d'autres. */
export function firstGame(text: string): { pgn: string; others: boolean } {
  let depth = 0;
  let started = false;
  let ended = false;
  for (const { 0: token, 1: comment, index } of text.matchAll(TOKEN)) {
    if (token === '(') depth += 1;
    const aside = depth > 0 || comment !== undefined;
    if (token === ')') depth -= 1;
    if (aside) continue;

    const tag = token.startsWith('[');
    if (ended || (tag && started)) return { pgn: text.slice(0, index), others: true };
    if (!tag) started = true;
    ended = RESULTS.has(token);
  }
  return { pgn: text, others: false };
}
