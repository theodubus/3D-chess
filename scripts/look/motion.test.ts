import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { type ArmAt, type BodyAt, type GameMotion, type Instant, detourOf, dipOf, findingsIn, lostOn, reportOf, tripsOf, wobbles } from './motion';

const IMAGE = 1 / 60;

/** Un bras au repos, tout droit, le coude sous l'épaule. */
function arm(changes: Partial<ArmAt> = {}): ArmAt {
  return {
    shoulder: new Vector3(0.16, 1, 0.5),
    elbow: new Vector3(0.2, 0.8, 0.4),
    hand: new Vector3(0.1, 0.78, 0.3),
    wrist: 10,
    fingers: Array.from({ length: 5 }, () => [10, 20, 10]),
    ...changes,
  };
}

function body(changes: Partial<BodyAt> = {}): BodyAt {
  return { head: new Vector3(0, 1.1, 0.4), back: new Vector3(0, 0.9, 0.5), right: arm(), left: arm(), ...changes };
}

/** Tant de secondes d'un mouvement des blancs, image par image ; les noirs ne bougent pas. */
function film(seconds: number, white: (at: number) => Partial<BodyAt>, playing?: (at: number) => Instant['playing']): Instant[] {
  return Array.from({ length: Math.round(seconds / IMAGE) + 1 }, (_, image) => {
    const at = image * IMAGE;
    return { seconds: at, at: '1w e4', bodies: { w: body(white(at)), b: body() }, playing: playing?.(at) };
  });
}

/** Une valeur qui va d'un repère au suivant, chacun un instant et une valeur. */
function through(...marks: (readonly [seconds: number, value: number])[]): (at: number) => number {
  return (at) => {
    const next = marks.findIndex(([seconds]) => seconds >= at);
    const [to, value] = marks[next === -1 ? marks.length - 1 : next] ?? [0, 0];
    const [from, before] = marks[Math.max(0, next === -1 ? marks.length - 1 : next - 1)] ?? [0, 0];
    return to === from || at >= to ? value : before + ((at - from) / (to - from)) * (value - before);
  };
}

function amounts(instants: readonly Instant[]): Record<string, number> {
  return Object.fromEntries(findingsIn(instants).map(({ measure, who, amount }) => [`${measure}, ${who}`, amount]));
}

describe('wobbles', () => {
  const at = Array.from({ length: 121 }, (_, image) => image * IMAGE);
  const seen = (...marks: (readonly [number, number])[]) => wobbles(at.map(through(...marks)), at, 20);

  it('trouve un recul bref entre deux avancées, de combien il recule, puis repart', () => {
    const [wobble, ...others] = seen([0.5, 0], [1, 100], [1.3, 60], [2, 150]);

    expect(others).toEqual([]);
    expect(at[wobble?.start ?? 0]).toBeCloseTo(1, 1);
    expect(wobble?.back).toBeCloseTo(40, 0);
    expect(wobble?.again).toBeCloseTo(90, 0);
  });

  it('laisse un simple aller et retour, une hésitation trop petite, et un recul qui prend son temps', () => {
    expect(seen([0, 0], [1, 100], [2, 0])).toEqual([]);
    expect(seen([0, 0], [1, 100], [1.2, 85], [2, 150])).toEqual([]);
    expect(seen([0, 0], [0.6, 100], [1.3, 60], [2, 150])).toEqual([]);
    expect(seen([0, 0], [2, 0])).toEqual([]);
    expect(wobbles([], [], 20)).toEqual([]);
  });

  it('laisse un retour au repos, même vif, si le geste suivant ne vient que plus tard', () => {
    expect(seen([0, 0], [0.4, 100], [0.7, 0], [1.4, 0], [1.8, 100])).toEqual([]);
    expect(seen([0, 0], [0.4, 100], [0.7, 0], [0.9, 0], [1.3, 100])).toHaveLength(1);
  });

  it('compte chaque recul d’un tremblement', () => {
    expect(seen([0, 0], [0.4, 50], [0.8, 0], [1.2, 50], [1.6, 0], [2, 50])).toHaveLength(3);
  });
});

describe('detourOf', () => {
  it('dit de combien un chemin s’allonge, vu d’en haut, et de combien il revient en arrière', () => {
    // Trois centimètres vers soi, puis sept vers l'avant : quatre de gagnés, dix parcourus.
    const back = [new Vector3(0, 0.8, 0), new Vector3(0, 0.9, 0.03), new Vector3(0, 0.8, -0.04)];
    expect(detourOf(back).more).toBeCloseTo(0.06, 9);
    expect(detourOf(back).back).toBeCloseTo(0.03, 9);
    // De côté, puis devant : le chemin s'allonge sans jamais revenir.
    const corner = [new Vector3(), new Vector3(0.03, 0, 0), new Vector3(0.03, 0, -0.04)];
    expect(detourOf(corner).more).toBeCloseTo(0.02, 9);
    expect(detourOf(corner).back).toBeCloseTo(0, 9);
  });

  it('ne trouve rien à redire à une ligne droite, si haut qu’elle passe, ni à un chemin vide', () => {
    expect(detourOf([new Vector3(), new Vector3(0.1, 0.5, 0.1), new Vector3(0.2, 0, 0.2)]).more).toBeCloseTo(0, 9);
    expect(detourOf([])).toEqual({ more: 0, back: 0 });
  });
});

describe('lostOn', () => {
  it('compte ce qu’un chemin s’éloigne de son arrivée, vu d’en haut, et autant pour en revenir', () => {
    // Un aller et retour de dix centimètres, pour finir où il a commencé.
    expect(lostOn([new Vector3(), new Vector3(0.1, 0, 0), new Vector3()])).toBeCloseTo(0.2, 9);
    // Un pas en arrière, puis tout droit.
    expect(lostOn([new Vector3(), new Vector3(0, 0, 0.02), new Vector3(0, 0, -0.1)])).toBeCloseTo(0.04, 9);
  });

  it('laisse un arc, si large qu’il soit, tant qu’il se rapproche', () => {
    const arc = Array.from({ length: 31 }, (_, step) => new Vector3(-Math.cos((Math.PI * step) / 30), 0.3, Math.sin((Math.PI * step) / 30)));
    expect(detourOf(arc).more).toBeGreaterThan(1);
    expect(lostOn(arc)).toBeCloseTo(0, 9);
    expect(lostOn([new Vector3(), new Vector3(0, 1, 0)])).toBe(0);
    expect(lostOn([])).toBe(0);
  });
});

describe('dipOf', () => {
  it('dit de combien une hauteur redescend avant de remonter', () => {
    expect(dipOf([0, 5, 10, 4, 0])).toBe(0);
    expect(dipOf([10, 0])).toBe(0);
    expect(dipOf([0, 10, 7, 12, 0])).toBe(3);
    expect(dipOf([0, 10, 2, 8, 0])).toBe(6);
  });
});

describe('tripsOf', () => {
  const moving = (way: (at: number) => number) => (at: number) => ({ right: arm({ hand: new Vector3(0, 0.8, way(at)) }) });

  it('coupe un mouvement là où la main s’arrête, mais pas là où elle fait demi-tour', () => {
    const stops = film(2, moving(through([0, 0.3], [0.5, 0], [1.2, 0], [2, 0.3])));
    const [there, back, ...others] = tripsOf(stops, 'w', 'right').filter(({ instants }) => detourOf(instants.map(({ bodies }) => bodies.w.right.hand)).more > 0 || instants.length > 12);
    expect(others).toEqual([]);
    expect(there?.instants[0]?.seconds).toBe(0);
    expect(there?.instants.at(-1)?.seconds).toBeLessThan(0.65);
    expect(back?.instants.at(-1)?.seconds).toBeCloseTo(2, 9);
    expect(there?.playing).toBe(false);

    const turns = film(1, moving(through([0, 0.3], [0.5, 0], [1, 0.3])));
    expect(tripsOf(turns, 'w', 'right')).toHaveLength(1);
  });

  it('coupe aussi quand la main qui joue prend une pièce, et quand elle la lâche', () => {
    const lead = (at: number) => ({ color: 'w', side: 'right', holding: at >= 0.3 && at < 0.6 ? 'white-pawn' : undefined }) as const;
    const film1 = film(0.9, moving(through([0, 0.3], [0.9, 0])), lead);
    const trips = tripsOf(film1, 'w', 'right');

    expect(trips.map(({ instants }) => instants.length)).toEqual([19, 19, 19]);
    expect(trips.every(({ playing }) => playing)).toBe(true);
    // La même main ne joue pas pour l'autre joueur, ni l'autre main pour celui-ci.
    expect(tripsOf(film1, 'b', 'right').some(({ playing }) => playing)).toBe(false);
    expect(tripsOf(film1, 'w', 'left').some(({ playing }) => playing)).toBe(false);
  });
});

describe('findingsIn', () => {
  it('ne trouve rien à redire à deux joueurs immobiles, sinon l’angle de leurs poignets', () => {
    expect(amounts(film(1, () => ({})))).toEqual({ 'Un poignet se casse, blancs': 10, 'Un poignet se casse, noirs': 10 });
  });

  it('voit la tête et le dos qui se balancent, dans les trois directions, et d’un seul joueur', () => {
    const way = through([0, 0], [0.5, 0.1], [0.8, 0.06], [1.5, 0.15]);
    for (const axis of ['x', 'y', 'z'] as const) {
      const swung = (at: number) => {
        const moved = new Vector3().setComponent('xyz'.indexOf(axis), way(at));
        return { head: moved, back: moved.clone().multiplyScalar(0.75) };
      };
      const found = amounts(film(2, swung));
      expect(found['La tête va et vient, blancs']).toBeCloseTo(40, 0);
      expect(found['Le dos va et vient, blancs']).toBeCloseTo(30, 0);
      expect(found['La tête va et vient, noirs']).toBeUndefined();
    }
  });

  it('voit la main qui recule en chemin, et si elle joue', () => {
    const recoils = (at: number) => ({ left: arm({ hand: new Vector3(0, 0.8, through([0, 0], [0.4, 0.05], [1, -0.05])(at)) }) });
    expect(amounts(film(1, recoils))['L’autre main fait un détour, blancs']).toBeCloseTo(100, 0);
    const [finding] = findingsIn(film(1, recoils, () => ({ color: 'w', side: 'left', holding: undefined }))).filter(({ measure }) => measure.includes('détour'));
    expect(finding).toMatchObject({ measure: 'La main qui joue fait un détour', at: '1w e4', who: 'blancs' });
    expect(finding?.amount).toBeCloseTo(100, 0);
    expect(finding?.detail).toBe('main gauche, au retour, dont 100 d’avant en arrière, en 1.00 s');
  });

  it('ne compte à la main que ce qu’elle ajoute au chemin de la pièce qu’elle tient', () => {
    // La tour contourne le roi, et la main la suit, quatre centimètres plus près de soi ; puis la même, qui recule seule.
    const round = (at: number) => new Vector3(0.1 * at, 0.8, through([0, 0], [0.5, 0.1], [1, 0])(at));
    const amount = (piece: (at: number) => Vector3) => {
      const moves = (at: number) => ({ right: arm({ hand: round(at).add(new Vector3(0, 0, 0.04)) }) });
      const found = amounts(film(1, moves, (at) => ({ color: 'w', side: 'right', holding: 'white-rook', piece: piece(at) })));
      return found['La main qui joue fait un détour, blancs'] ?? 0;
    };
    expect(amount(round)).toBeCloseTo(0, 6);
    expect(amount((at) => new Vector3(0.1 * at, 0.8, 0))).toBeGreaterThan(100);
  });

  it('voit la main qui redescend avant de remonter', () => {
    const dips = (at: number) => ({ right: arm({ hand: new Vector3(0.3 * at, through([0, 0.8], [0.4, 0.9], [0.6, 0.87], [1, 0.95])(at), 0) }) });
    expect(amounts(film(1, dips))['Une main redescend en chemin, blancs']).toBeCloseTo(30, 0);
  });

  it('mesure la vitesse de la tête, des mains et des coudes, mais pas entre deux images éloignées', () => {
    const point = (speed: number) => (at: number) => new Vector3(speed * at, 0.8, 0);
    const moves = (at: number) => ({ head: point(0.5)(at), right: arm({ hand: point(1.5)(at) }), left: arm({ elbow: point(2)(at) }) });
    const found = amounts(film(0.5, moves));
    expect(found['La tête va vite, blancs']).toBeCloseTo(50, 6);
    expect(found['Une main va vite, blancs']).toBeCloseTo(150, 6);
    expect(found['Un coude va vite, blancs']).toBeCloseTo(200, 6);

    const sparse = film(3, moves).filter((_, image) => image % 6 === 0);
    expect(Object.keys(amounts(sparse)).filter((name) => name.includes('vite'))).toEqual([]);
  });

  it('compte le temps qu’un bras garde le coude plus haut que l’épaule, sauf s’il joue', () => {
    const raised = (at: number) => ({ left: arm({ elbow: new Vector3(0.2, at > 0.25 && at < 0.75 ? 1.01 : 0.9, 0.4) }) });
    expect(amounts(film(1, raised))['Un bras qui ne joue pas lève le coude, blancs']).toBeCloseTo(0.5, 1);
    const played = film(1, raised, () => ({ color: 'w', side: 'left', holding: undefined }));
    expect(amounts(played)['Un bras qui ne joue pas lève le coude, blancs']).toBeUndefined();
    const other = film(1, raised, () => ({ color: 'w', side: 'right', holding: undefined }));
    expect(amounts(other)['Un bras qui ne joue pas lève le coude, blancs']).toBeCloseTo(0.5, 1);
  });

  it('laisse la main qui vient de jouer finir son geste, le coude encore haut, jusqu’à ce qu’elle soit rentrée', () => {
    const lead = (at: number) => (at < 0.3 ? ({ color: 'w', side: 'left', holding: 'white-pawn' } as const) : undefined);
    const home = (until: number) => (at: number) => ({
      left: arm({ elbow: new Vector3(0.2, at < until ? 1.01 : 0.9, 0.4), hand: new Vector3(0, 0.8, through([0, 0], [0.7, 0.3], [2, 0.3])(at)) }),
    });
    expect(amounts(film(2, home(0.6), lead))['Un bras qui ne joue pas lève le coude, blancs']).toBeUndefined();
    // Rentrée, elle ne joue plus : le coude qui reste levé se compte.
    expect(amounts(film(2, home(1.5), lead))['Un bras qui ne joue pas lève le coude, blancs']).toBeCloseTo(0.7, 1);
  });

  it('dit le pire angle d’un poignet, et de combien un doigt passe ce que plie une vraie main', () => {
    const bent = (at: number) => ({
      right: arm({ wrist: 70 * at, fingers: [[10, 106 * at, 10], ...Array.from({ length: 4 }, () => [10, 100, 10] as const)] }),
    });
    const found = findingsIn(film(1, bent));
    expect(found.find(({ measure }) => measure === 'Un poignet se casse')).toMatchObject({ who: 'blancs', detail: 'main droite' });
    expect(amounts(film(1, bent))['Un poignet se casse, blancs']).toBeCloseTo(70, 6);
    const finger = found.find(({ measure }) => measure === 'Un doigt se plie trop');
    expect(finger?.amount).toBeCloseTo(46, 6);
    expect(finger?.detail).toBe('main droite, pouce au premier pli, 106° en tout');
  });

  it('garde le pire de chaque demi-coup, le plus grand d’abord', () => {
    const instants = film(2, (at) => ({ right: arm({ wrist: at < 1 ? 80 * at : 90 * (at - 1) }) })).map((instant) => ({ ...instant, at: instant.seconds < 1 ? '1w e4' : '1b e5' }));
    const wrists = findingsIn(instants).filter(({ measure, who }) => measure === 'Un poignet se casse' && who === 'blancs');
    expect(wrists.map(({ at }) => at)).toEqual(['1b e5', '1w e4']);
  });
});

describe('reportOf', () => {
  const finding = { measure: 'Un poignet se casse', at: '1. e4', who: 'blancs', amount: 70, detail: 'main droite', ply: 1 } as const;
  const game = (findings: GameMotion['findings'], index = 0) => ({ name: 'Essai', plies: 2, game: index, findings });

  it('nomme ce qui passe la limite, le pire d’abord, avec de quoi en demander la planche', () => {
    const report = reportOf([game([finding]), game([{ ...finding, amount: 90, ply: 2 }, { ...finding, amount: 65 }], 3)], 2);

    expect(report).toContain('Un poignet se casse, au-delà de 60 ° : 3\n  90 °, Essai, 1. e4, blancs : main droite (--game 3 --ply 2)\n  70 °');
    expect(report).toContain('… et 1 de moins');
  });

  it('dit le pire même quand rien ne passe la limite, et les secondes au centième', () => {
    const raised = { ...finding, measure: 'Un bras qui ne joue pas lève le coude', amount: 0.123, detail: '' } as const;
    const report = reportOf([game([raised])], 5);

    expect(report).toContain('Un bras qui ne joue pas lève le coude : rien au-delà de 0.2 s ; au pire, 0.12 s, Essai, 1. e4, blancs (--game 0 --ply 1)');
    expect(report).toContain('La tête va vite : rien au-delà de 100 cm/s\n');
  });
});
