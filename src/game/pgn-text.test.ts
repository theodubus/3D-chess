import { describe, expect, it } from 'vitest';
import { firstGame, withoutAsides } from './pgn-text';

describe('withoutAsides', () => {
  it.each([
    ['deux commentaires de suite', '1. e4 { a } { b } e5', '1. e4             e5'],
    ['une variante, et celle qu’elle contient', '1. e4 (1. d4 (1. c4) d5) e5', '1. e4                    e5'],
    ['une parenthèse dans un commentaire', '1. e4 { :( } e5', '1. e4        e5'],
    ['un commentaire sur plusieurs lignes', '1. e4 {a\r\nb} e5', '1. e4   \r\n   e5'],
    ['la fin d’une ligne', '1. e4 ; a { b\ne5', '1. e4        \ne5'],
    ['une ligne ignorée', '% a\n1. e4', '   \n1. e4'],
    [
      'un commentaire, mais rien dans les balises',
      '[Event "Rapide (10+0) ; {x}"]\n[ Site   "a \\" (" ]\n{ a } 1. e4 (1. d4) e5',
      '[Event "Rapide (10+0) ; {x}"]\n[ Site   "a \\" (" ]\n      1. e4         e5',
    ],
  ])('efface %s, sans rien déplacer', (_, text, bare) => {
    expect(withoutAsides(text)).toBe(bare);
  });

  it.each([
    ['un signe % au milieu d’une ligne', '1. e4 % e5'],
    ['une parenthèse jamais fermée', '1. e4 (1. d4 (1. c4) e5 2. Nf3'],
    ['une parenthèse jamais ouverte', '1. e4 ) e5'],
    ['un commentaire jamais fermé', '1. e4 { a e5'],
  ])('laisse telles quelles %s', (_, text) => {
    expect(withoutAsides(text)).toBe(text);
  });
});

describe('firstGame', () => {
  const first = '[Event "a"]\n[Site "b"]\n\n1. e4 e5 1-0\n\n';

  it.each([
    ['avec ses balises', '[Event "c"]\n\n1. d4 *'],
    ['sans balise', '1. d4 *'],
    ['sans balise ni numéro', 'd4 *'],
  ])('s’arrête avant la partie suivante, %s', (_, second) => {
    expect(firstGame(first + second)).toEqual({ pgn: first, others: true });
  });

  it.each(['1-0', '0-1', '1/2-1/2', '*'])('connaît la fin de partie %s', (result) => {
    const pgn = `1. e4 ${result} `;

    expect(firstGame(`${pgn}1. d4 *`)).toEqual({ pgn, others: true });
  });

  it('reprend après une variante ou un commentaire', () => {
    const pgn = '1. e4 (1. d4 (1. c4)) { a } 1-0 ';

    expect(firstGame(`${pgn}1. d4 *`)).toEqual({ pgn, others: true });
  });

  it('reconnaît la partie suivante à ses balises, même sans résultat', () => {
    expect(firstGame('1. e4 e5\n\n[Event "c"]\n\n1. d4 *')).toEqual({
      pgn: '1. e4 e5\n\n',
      others: true,
    });
  });

  it.each([
    ['une partie seule', first],
    ['un commentaire après le résultat', `${first}{ fin } ; fin\n% fin`],
    ['une variante après le résultat', `${first}(1... c5)`],
    ['un résultat dans une variante ou un commentaire', '1. e4 (1. d4 1-0) { 1-0 } e5 2. Nf3 *'],
    ['une balise dans un commentaire', '1. e4 {\n[Event "c"]\n} e5 *'],
    ['un texte qui n’est pas un PGN', 'bonjour (à tous'],
    ['rien', ''],
  ])('rend tout le texte quand il n’y en a pas d’autre : %s', (_, text) => {
    expect(firstGame(text)).toEqual({ pgn: text, others: false });
  });
});
