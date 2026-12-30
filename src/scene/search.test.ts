import { describe, expect, it } from 'vitest';
import { type Search, Searches, finish } from './search';

/** Une recherche en tant d'essais, qui note chacun. */
function* trying(name: string, tries: number, seen: string[] = []): Search<string> {
  for (let one = 1; one <= tries; one += 1) {
    seen.push(`${name}${String(one)}`);
    yield;
  }
  return name;
}

/** La même, qui ne rend rien : elle note qu'elle a fini. */
function* noting(name: string, tries: number, seen: string[]): Search<void> {
  seen.push(yield* trying(name, tries, seen));
}

describe('finish', () => {
  it('mène une recherche jusqu’au bout, et rend ce qu’elle trouve', () => {
    const seen: string[] = [];
    expect(finish(trying('a', 3, seen))).toBe('a');
    expect(seen).toEqual(['a1', 'a2', 'a3']);
    expect(finish(trying('b', 0))).toBe('b');
  });
});

describe('Searches', () => {
  it('avance d’un essai au moins, et s’arrête dès que le temps manque', () => {
    const [searches, seen] = [new Searches(), [] as string[]];
    expect(searches.pending).toBe(false);
    searches.add(noting('a', 2, seen));
    expect(searches.pending).toBe(true);
    expect(searches.advance(() => true)).toBe(false);
    expect(seen).toEqual(['a1']);
    expect(searches.advance(() => true)).toBe(false);
    expect(searches.advance(() => true)).toBe(true);
    expect(seen).toEqual(['a1', 'a2', 'a']);
    expect(searches.pending).toBe(false);
  });

  it('mène les recherches dans l’ordre : la suivante attend que la première ait trouvé', () => {
    const [searches, seen] = [new Searches(), [] as string[]];
    searches.add(noting('a', 1, seen));
    searches.add(noting('b', 1, seen));
    let left = 3;
    expect(searches.advance(() => (left -= 1) === 0)).toBe(false);
    expect(seen).toEqual(['a1', 'a', 'b1']);
    expect(searches.advance()).toBe(true);
    expect(seen).toEqual(['a1', 'a', 'b1', 'b']);
  });

  it('ne fait rien quand il n’y a rien à chercher', () => {
    expect(new Searches().advance(() => true)).toBe(true);
  });
});
