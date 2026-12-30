import { MathUtils } from 'three';
import { describe, expect, it } from 'vitest';
import type { Grasp } from './grasp';
import { type Hold, type Place, seekHold, steady, turnedBy } from './hold';
import { finish } from './search';

const FLAT: Grasp = { dive: 0.25, yaw: 0, elbow: -1.05 };
const STEEP: Grasp = { dive: 1.2, yaw: 0.7, elbow: 0 };

/** Un trajet en douze parts, où rien ne gêne et où le poignet reste droit, sauf ce qu'on en dit. */
function route({
  strain = () => 0,
  touch = () => 0,
  every = 1,
}: {
  strain?: (grasp: Grasp, share: number) => number;
  touch?: (grasp: Grasp, share: number) => number;
  every?: number;
} = {}): Place[] {
  /** La prise la plus proche de ce que fait la main à cet endroit. */
  const at = (hold: Hold, share: number) => (turnedBy(hold, share) < 0.5 ? hold.take : hold.put);
  return Array.from({ length: 13 }, (_, index) => {
    const share = index / 12;
    return {
      share,
      main: index % every === 0,
      strains: (grasp, elbows) => elbows.map((elbow) => strain({ ...grasp, elbow }, share)),
      attempt: (hold) => ({ sum: touch(at(hold, share), share), strain: strain(at(hold, share), share) }),
    };
  });
}

describe('turnedBy', () => {
  it('passe de la première prise à la seconde entre les deux parts dites, et pas en dehors', () => {
    const hold: Hold = { take: FLAT, put: STEEP, turning: [0.25, 0.75] };
    expect([0, 0.25, 0.5, 0.75, 1].map((share) => turnedBy(hold, share))).toEqual([0, 0, 0.5, 1, 1]);
  });

  it('ne change rien d’une seule prise', () => {
    expect(steady(FLAT)).toMatchObject({ take: FLAT, put: FLAT });
    expect([0, 0.3, 1].map((share) => turnedBy(steady(FLAT), share))).toEqual([0, 0, 0]);
  });
});

describe('seekHold', () => {
  const seek = (places: Place[]) => finish(seekHold(places));

  it('garde le coude au plus bas et la main devant, tant que le poignet est à son aise', () => {
    const { take, put } = seek(route());
    expect(take).toMatchObject({ yaw: 0, elbow: -1.05 });
    expect(put).toEqual(take);
    // Vingt degrés partout ne changent rien non plus.
    expect(seek(route({ strain: () => MathUtils.degToRad(20) })).take).toEqual(take);
  });

  it('lève le coude pour ne pas casser le poignet, d’aussi peu que possible', () => {
    const strain = ({ elbow }: Grasp) => MathUtils.degToRad(elbow < -0.8 ? 60 : 25);
    expect(seek(route({ strain })).take.elbow).toBe(-0.55);
    // Dix degrés de trop ne valent pas de le lever jusqu'en haut.
    const slight = ({ elbow }: Grasp) => MathUtils.degToRad(elbow < 0.2 ? 32 : 25);
    expect(seek(route({ strain: slight })).take.elbow).toBe(-1.05);
  });

  it('prend la pièce d’une façon et la pose d’une autre, quand les deux bouts ne veulent pas la même', () => {
    const wanted = (share: number) => (share < 0.5 ? 0.7 : -0.7);
    const { take, put, turning } = seek(route({ strain: ({ yaw }, share) => Math.abs(yaw - wanted(share)) }));
    expect(take.yaw).toBeGreaterThan(0.3);
    expect(put.yaw).toBeLessThan(-0.3);
    expect(turning).toEqual([0.25, 0.75]);
  });

  /** Une seule plongée passe ; au départ, le poignet préfère une main tournée, et à l'arrivée, une main droit devant. */
  const undecided = (start: Record<number, number>) =>
    route({
      touch: ({ dive }) => (dive === 0.8 ? 0 : 0.02),
      strain: ({ yaw }, share) => (share < 0.5 ? (start[yaw] ?? 2) : yaw === 0 ? 0 : 2),
    });

  it('ne tourne pas la main au prix d’une grande boucle du poignet', () => {
    const places = undecided({ 0.7: 0, 0: 0.6 });
    /** Tourner autant ferait faire au poignet une boucle de tant de mètres. */
    const yaws = (loop: number) => {
      const { take, put } = finish(seekHold(places, undefined, ({ take: one, put: other }) => loop * Math.abs(one.yaw - other.yaw)));
      return [take.yaw, put.yaw];
    };
    expect(yaws(0)).toEqual([0.7, 0]);
    // Un centimètre ne se remarque pas ; pour six, elle garde la même prise, le poignet un peu plus plié.
    expect(yaws(0.01 / 0.7)).toEqual([0.7, 0]);
    expect(yaws(0.06 / 0.7)).toEqual([0, 0]);
  });

  it('cherche une autre façon de tourner quand la première fait une boucle, même si rien ne la gêne', () => {
    const places = route({ strain: ({ yaw }, share) => (share % 1 === 0 ? 2 * Math.abs(yaw - (share ? -1.1 : 1.1)) : 0) });
    expect(finish(seekHold(places)).turning).toEqual([0.25, 0.75]);
    const loopOf = ({ turning: [from] }: Hold) => (from === 0.5 ? 0.01 : 0.06);
    expect(finish(seekHold(places, undefined, loopOf)).turning).toEqual([0.5, 0.96]);
  });

  it('garde à chaque bout des mains différentes, plutôt que la même, le coude plus haut', () => {
    // Droit devant, elle n'est que la quatrième au départ, mais la seule à ne pas faire de boucle.
    const loopOf = ({ take: one, put: other }: Hold) => 0.05 * Math.abs(one.yaw - other.yaw);
    const { take, put } = finish(seekHold(undecided({ 0.7: 0, 0.35: 0.56, [-0.35]: 0.58, 0: 0.64 }), undefined, loopOf));
    expect([take.yaw, put.yaw]).toEqual([0, 0]);
  });

  it('compte l’angle du poignet en chemin aussi, pas seulement aux deux bouts', () => {
    // La main la plus simple se casse au milieu.
    const strain = ({ yaw }: Grasp, share: number) => (yaw === 0 && Math.abs(share - 0.5) < 0.2 ? 1.2 : 0);
    expect(seek(route({ strain })).take.yaw).not.toBe(0);
  });

  it('ne traverse rien, quitte à casser un peu plus le poignet', () => {
    const touch = ({ dive }: Grasp) => (dive < 0.8 ? 0.02 : 0);
    const strain = ({ dive }: Grasp) => dive / 2;
    const { take, put } = seek(route({ touch, strain }));
    expect([take.dive, put.dive]).toEqual([0.8, 0.8]);
  });

  it('tourne la main plus tôt ou plus tard si un seul bout ne laisse qu’une prise', () => {
    // Au départ, une seule façon de prendre, qui se casse dès que la pièce est partie.
    const start = route({
      touch: ({ yaw }, share) => (share === 0 && yaw !== 1.1 ? 0.02 : 0),
      strain: ({ yaw }, share) => (share > 0.2 && yaw === 1.1 ? 1.2 : 0),
    });
    expect(seek(start)).toMatchObject({ take: { yaw: 1.1 }, put: { yaw: 0 }, turning: [0.04, 0.5] });
    const end = route({
      touch: ({ yaw }, share) => (share === 1 && yaw !== 1.1 ? 0.02 : 0),
      strain: ({ yaw }, share) => (share < 0.72 && yaw === 1.1 ? 1.2 : 0),
    });
    expect(seek(end)).toMatchObject({ take: { yaw: 0 }, put: { yaw: 1.1 }, turning: [0.5, 0.96] });
  });

  it('cherche à nouveau des prises qui passent là où les premières ont buté, même entre deux endroits principaux', () => {
    // Entre les deux bouts, un obstacle que seule une main très tournée évite, et que les endroits principaux ne montrent pas.
    const places = route({ every: 2, touch: ({ yaw }, share) => (Math.abs(share - 5 / 12) < 0.01 && yaw !== -1.1 ? 0.03 : 0) });
    const hold = seek(places);
    expect(places.reduce((sum, place) => sum + place.attempt(hold, Infinity).sum, 0)).toBe(0);
    expect([hold.take.yaw, hold.put.yaw]).toContain(-1.1);
  });

  it('garde la moins mauvaise si aucune ne passe, sans chercher sans fin', () => {
    let tried = 0;
    const touch = ({ yaw }: Grasp) => {
      tried += 1;
      return 0.01 + Math.abs(yaw - 0.7) / 10;
    };
    const { take, put } = seek(route({ touch }));
    expect([take.yaw, put.yaw]).toEqual([0.7, 0.7]);
    expect(tried).toBeLessThan(2500);
  });

  it('tient compte de ce que `last` dit qu’elle traverse encore', () => {
    const asked: Hold[] = [];
    const hold = finish(
      seekHold(route(), function* (tried) {
        asked.push(tried);
        yield;
        return tried.take.yaw === 0 ? 0.01 : 0;
      }),
    );
    expect(asked.length).toBeGreaterThan(1);
    expect(hold.take.yaw).not.toBe(0);
  });

  it('rend la main après chaque essai, et trouve la même chose que d’une traite', () => {
    let looked = 0;
    const places = route({ strain: ({ yaw }) => Math.abs(yaw - 0.35) }).map((place): Place => ({
      ...place,
      attempt: (...asked) => {
        looked += 1;
        return place.attempt(...asked);
      },
    }));
    const search = seekHold(places);
    let most = 0;
    let found = search.next();
    for (; !found.done; found = search.next()) {
      most = Math.max(most, looked);
      looked = 0;
    }
    expect(most).toBe(1);
    expect(found.value).toEqual(seek(places));
  });
});
